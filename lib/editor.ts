import "server-only";
import { hrefForRepoPath, NOTEBOOK_SEGMENT } from "./content";

/**
 * Editing notes from the site. The deployed site can't change its own files,
 * so a save is a commit to the GitHub repository; Vercel then rebuilds main,
 * and the page shows the change a minute or two later.
 *
 *   ABHYASA_GITHUB_TOKEN   a fine-grained token with "Contents: read and write"
 *                          on this repository only. Without it, editing is off.
 *   ABHYASA_GITHUB_REPO    owner/name (default shashankbl/ABHYASA)
 *   ABHYASA_GITHUB_BRANCH  the branch Vercel deploys (default main)
 *
 * Only documents (.mdx, .md) under content/ can be read or written, plus a
 * chapter's introduction (_intro.mdx or .md in its folder).
 */

const DEFAULT_REPO = "shashankbl/ABHYASA";
const DEFAULT_BRANCH = "main";

function token(): string | undefined {
  const value = process.env.ABHYASA_GITHUB_TOKEN;
  return value && value.length > 0 ? value : undefined;
}

/** True when the site can save edits. Read at build time for the Edit links. */
export function editingEnabled(): boolean {
  return token() !== undefined;
}

function repo(): string {
  return process.env.ABHYASA_GITHUB_REPO || DEFAULT_REPO;
}

function branch(): string {
  return process.env.ABHYASA_GITHUB_BRANCH || DEFAULT_BRANCH;
}

/** Overridable for local testing against a stand-in server. */
function apiBase(): string {
  return process.env.ABHYASA_GITHUB_API_URL || "https://api.github.com";
}

const SEGMENT = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;
const DOCUMENT = /\.(mdx|md)$/;

/**
 * A repository path that may be edited: content/<subject>/…/<name>.mdx|.md,
 * every segment plain (no "..", no hidden or "_" names, no "notebook").
 * Returns the cleaned path, or undefined.
 */
export function editablePath(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const parts = value.split("/");
  if (parts.length < 3 || parts[0] !== "content") return undefined;
  const rest = parts.slice(1);
  // A chapter's introduction: content/[<group>/]<subject>/<chapter>/_intro.mdx (or .md).
  const last = rest[rest.length - 1];
  // A cover's settings: content/[<group>/]<subject>/_subject.yml (the notes'
  // title and description) and …/<chapter>/_chapter.yml (a chapter's title).
  if ((last === "_subject.yml" && rest.length >= 2) || (last === "_chapter.yml" && rest.length >= 3)) {
    return rest.slice(0, -1).every((part) => SEGMENT.test(part) && part !== NOTEBOOK_SEGMENT) ? parts.join("/") : undefined;
  }
  if (rest.length >= 3 && /^_(intro|references)\.(mdx|md)$/.test(last)) {
    return rest.slice(0, -1).every((part) => SEGMENT.test(part) && part !== NOTEBOOK_SEGMENT) ? parts.join("/") : undefined;
  }
  if (!rest.every((part) => SEGMENT.test(part) && part !== NOTEBOOK_SEGMENT)) return undefined;
  if (!DOCUMENT.test(rest[rest.length - 1])) return undefined;
  const stem = rest[rest.length - 1].replace(DOCUMENT, "");
  if (stem === NOTEBOOK_SEGMENT || stem.includes(".")) return undefined;
  return parts.join("/");
}

export type RepoFile = { source: string; sha: string };

export class EditorError extends Error {
  constructor(
    message: string,
    readonly kind: "conflict" | "exists" | "missing" | "github",
  ) {
    super(message);
  }
}

async function github(path: string, init?: RequestInit): Promise<Response> {
  const key = token();
  if (!key) throw new EditorError("Editing isn't set up: ABHYASA_GITHUB_TOKEN is missing.", "github");
  return fetch(`${apiBase()}/repos/${repo()}/contents/${path.split("/").map(encodeURIComponent).join("/")}${init?.method === "PUT" ? "" : `?ref=${encodeURIComponent(branch())}`}`, {
    ...init,
    cache: "no-store",
    headers: {
      Accept: "application/vnd.github+json",
      Authorization: `Bearer ${key}`,
      "X-GitHub-Api-Version": "2022-11-28",
      ...(init?.body ? { "Content-Type": "application/json" } : {}),
    },
  });
}

/** The file as it is now on the deployed branch, or undefined if there is none. */
export async function readFile(path: string): Promise<RepoFile | undefined> {
  const response = await github(path);
  if (response.status === 404) return undefined;
  if (!response.ok) throw new EditorError(`GitHub answered ${response.status} when reading ${path}.`, "github");
  const data = (await response.json()) as { content?: string; sha?: string; type?: string };
  if (data.type !== "file" || typeof data.content !== "string" || typeof data.sha !== "string") {
    throw new EditorError(`${path} isn't a file.`, "github");
  }
  return { source: Buffer.from(data.content, "base64").toString("utf8"), sha: data.sha };
}

/**
 * Commit `source` to `path`. Pass the sha the edit started from: if the file
 * has changed since, GitHub refuses and nothing is overwritten. Without a sha
 * the file must not exist yet. Returns the new sha.
 */
export async function writeFile(path: string, source: string, sha: string | undefined, message: string): Promise<string> {
  const response = await github(path, {
    method: "PUT",
    body: JSON.stringify({
      message,
      content: Buffer.from(source, "utf8").toString("base64"),
      branch: branch(),
      ...(sha ? { sha } : {}),
    }),
  });
  if (response.status === 409 || (response.status === 422 && sha)) {
    throw new EditorError("This note changed on GitHub since you opened it. Reload to get the latest version.", "conflict");
  }
  if (response.status === 422) {
    throw new EditorError("A note with this name already exists. Choose another name, or open that note to edit it.", "exists");
  }
  if (response.status === 404) {
    throw new EditorError("GitHub couldn't find the repository or branch. Check ABHYASA_GITHUB_REPO and the token's access.", "missing");
  }
  if (!response.ok) throw new EditorError(`GitHub answered ${response.status} when saving.`, "github");
  const data = (await response.json()) as { content?: { sha?: string } };
  return data.content?.sha ?? "";
}

/** Where a saved document (or a chapter's introduction) appears on the site. */
export function pageHref(path: string): string {
  return hrefForRepoPath(path);
}
