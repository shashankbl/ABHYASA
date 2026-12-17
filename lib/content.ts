import "server-only";
import fs from "node:fs";
import path from "node:path";
import { parse as parseYaml } from "yaml";
import type { Notebook } from "./notebook";
import { DEFAULT_AUTHOR } from "./site";

/**
 * Notes are organized by subject. Every top-level folder under content/ is a
 * subject, and it holds interactive documents and notebooks side by side, in
 * topic sub-folders as deep as you like:
 *
 *   content/
 *   └── machine-learning/                  → /machine-learning
 *       ├── _subject.yml                     (optional: title, description, order)
 *       ├── gradient-descent.mdx           → /machine-learning/gradient-descent
 *       └── transformers/
 *           └── attention.ipynb            → /machine-learning/transformers/attention
 *
 * Names starting with "." or "_" are skipped, so `_drafts/` stays unpublished.
 */

export const CONTENT_ROOT = path.join(process.cwd(), "content");

/** First URL segments that belong to the app, so a subject can't use them. */
const RESERVED_SUBJECTS = new Set(["api", "login", "download", "favicon.ico", "robots.txt"]);

const EXTENSIONS: Record<string, NoteKind> = {
  ".mdx": "doc",
  ".md": "doc",
  ".ipynb": "notebook",
};

export type NoteKind = "doc" | "notebook";

export type Subject = {
  slug: string;
  href: string;
  title: string;
  description?: string;
  order: number;
};

export type NoteSummary = {
  kind: NoteKind;
  /** Path segments under the subject, e.g. ["transformers", "attention"]. */
  slug: string[];
  subject: string;
  href: string;
  /** Where the downloadable copy lives (.html for documents, .ipynb for notebooks). */
  downloadHref: string;
  title: string;
  author: string;
  description?: string;
  date?: string;
  tags: string[];
  /** Folders between the subject and the file, e.g. ["transformers"]. */
  topic: string[];
};

export type DocNote = NoteSummary & { kind: "doc"; format: "mdx" | "md"; body: string };
export type NotebookNote = NoteSummary & { kind: "notebook"; notebook: Notebook; raw: string };
export type Note = DocNote | NotebookNote;

/* ----------------------------------------------------------------------- */
/* Helpers                                                                  */
/* ----------------------------------------------------------------------- */

function isHidden(name: string): boolean {
  return name.startsWith(".") || name.startsWith("_");
}

function walk(dir: string): string[] {
  const files: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    // Skips hidden entries (such as Jupyter's .ipynb_checkpoints) and _drafts.
    if (isHidden(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) files.push(...walk(full));
    else if (path.extname(entry.name) in EXTENSIONS) files.push(full);
  }
  return files.sort();
}

/** The id of a topic's section on its subject page, e.g. "topic-optimization". */
export function topicAnchor(topic: string[]): string {
  return "topic-" + topic.map((part) => part.toLowerCase().replace(/[^a-z0-9]+/g, "-")).join("--");
}

export function humanize(name: string): string {
  return name.replace(/[-_]+/g, " ").replace(/^\w/, (c) => c.toUpperCase());
}

function asDateString(value: unknown): string | undefined {
  if (value instanceof Date && !Number.isNaN(value.getTime())) return value.toISOString().slice(0, 10);
  if (typeof value === "string" && value.trim()) return value.trim();
  return undefined;
}

function asTags(value: unknown): string[] {
  if (Array.isArray(value)) return value.map(String);
  if (typeof value === "string") return value.split(",").map((t) => t.trim()).filter(Boolean);
  return [];
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function nameOf(value: unknown): string {
  if (typeof value === "string") return value.trim();
  const name = asRecord(value).name;
  return typeof name === "string" ? name.trim() : "";
}

/**
 * The first of `values` that names someone: a string, or a list of strings or
 * {name} objects (Jupyter's `metadata.authors`). Falls back to DEFAULT_AUTHOR.
 */
function asAuthor(...values: unknown[]): string {
  for (const value of values) {
    const names = (Array.isArray(value) ? value : [value]).map(nameOf).filter(Boolean);
    if (names.length) return names.join(", ");
  }
  return DEFAULT_AUTHOR;
}

/** Route params may arrive still percent-encoded ("my%20note"). */
function decode(part: string): string {
  try {
    return decodeURIComponent(part);
  } catch {
    return part;
  }
}

function isSafeSegment(part: string): boolean {
  return part !== "" && part !== "." && part !== ".." && !/[\\/]/.test(part) && !isHidden(part);
}

function urlPath(parts: string[]): string {
  return "/" + parts.map(encodeURIComponent).join("/");
}

/* ----------------------------------------------------------------------- */
/* Subjects                                                                 */
/* ----------------------------------------------------------------------- */

function subjectDirs(): string[] {
  if (!fs.existsSync(CONTENT_ROOT)) return [];
  return fs
    .readdirSync(CONTENT_ROOT, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && !isHidden(entry.name))
    .map((entry) => entry.name)
    .filter((name) => {
      if (!RESERVED_SUBJECTS.has(name.toLowerCase())) return true;
      console.warn(`[abhyasa] content/${name}/ is skipped: "${name}" is a reserved path.`);
      return false;
    });
}

function readSubject(name: string): Subject {
  const file = path.join(CONTENT_ROOT, name, "_subject.yml");
  const meta = fs.existsSync(file) ? asRecord(parseYaml(fs.readFileSync(file, "utf8"))) : {};
  return {
    slug: name,
    href: urlPath([name]),
    title: typeof meta.title === "string" ? meta.title : humanize(name),
    description: typeof meta.description === "string" ? meta.description : undefined,
    order: typeof meta.order === "number" ? meta.order : Number.MAX_SAFE_INTEGER,
  };
}

export function listSubjects(): Subject[] {
  return subjectDirs()
    .map(readSubject)
    .sort((a, b) => a.order - b.order || a.title.localeCompare(b.title));
}

export function getSubject(slug: string): Subject | undefined {
  const name = decode(slug);
  return subjectDirs().includes(name) ? readSubject(name) : undefined;
}

/* ----------------------------------------------------------------------- */
/* Notes                                                                    */
/* ----------------------------------------------------------------------- */

const FRONTMATTER = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/;

export function splitFrontmatter(source: string): { data: Record<string, unknown>; body: string } {
  const match = FRONTMATTER.exec(source);
  if (!match) return { data: {}, body: source };
  return { data: asRecord(parseYaml(match[1])), body: source.slice(match[0].length) };
}

/** A "# Heading" that opens the text (blank lines before it are fine). */
export const LEADING_HEADING = /^\s*#\s+(.+)(?:\r?\n|$)/;

function firstHeading(markdown: string): string | undefined {
  return /^#\s+(.+)$/m.exec(markdown)?.[1]?.trim();
}

export function joinSource(source: string | string[] | undefined): string {
  return Array.isArray(source) ? source.join("") : (source ?? "");
}

function readNote(subject: string, file: string): Note {
  const relative = path.relative(path.join(CONTENT_ROOT, subject), file);
  const extension = path.extname(relative);
  const slug = relative.slice(0, -extension.length).split(path.sep);
  const kind = EXTENSIONS[extension];
  const base = {
    slug,
    subject,
    href: urlPath([subject, ...slug]),
    downloadHref: urlPath(["download", subject, ...slug]),
    topic: slug.slice(0, -1),
  };
  const fallbackTitle = humanize(slug[slug.length - 1]);
  const raw = fs.readFileSync(file, "utf8");

  if (kind === "notebook") {
    const notebook = JSON.parse(raw) as Notebook;
    const meta = asRecord(notebook.metadata);
    const own = asRecord(meta.abhyasa);
    const firstMarkdown = notebook.cells?.find((cell) => cell.cell_type === "markdown");
    const title = [own.title, meta.title].find((t): t is string => typeof t === "string");
    return {
      ...base,
      kind,
      title: title ?? firstHeading(joinSource(firstMarkdown?.source)) ?? fallbackTitle,
      author: asAuthor(own.author, meta.authors),
      description: typeof own.description === "string" ? own.description : undefined,
      date: asDateString(own.date),
      tags: asTags(own.tags),
      notebook,
      raw,
    };
  }

  const { data, body } = splitFrontmatter(raw);
  // The page header shows the title, so a leading "# Title" line would repeat it.
  const leading = LEADING_HEADING.exec(body);
  const title = typeof data.title === "string" ? data.title : (leading?.[1].trim() ?? fallbackTitle);
  return {
    ...base,
    kind: "doc",
    format: extension === ".md" ? "md" : "mdx",
    title,
    author: asAuthor(data.author),
    description: typeof data.description === "string" ? data.description : undefined,
    date: asDateString(data.date),
    tags: asTags(data.tags),
    body: leading && leading[1].trim() === title ? body.slice(leading[0].length) : body,
  };
}

function summarize(note: Note): NoteSummary {
  const { kind, slug, subject, href, downloadHref, title, author, description, date, tags, topic } = note;
  return { kind, slug, subject, href, downloadHref, title, author, description, date, tags, topic };
}

/** Every note in a subject, ordered by topic folder, then title. */
export function listNotes(subject: string): NoteSummary[] {
  const notes = walk(path.join(CONTENT_ROOT, subject)).map((file) =>
    summarize(readNote(subject, file)),
  );

  // `a.mdx` and `a.ipynb` in the same folder would share one URL.
  const seen = new Map<string, NoteKind>();
  for (const note of notes) {
    const previous = seen.get(note.href);
    if (previous) {
      throw new Error(
        `Two notes share the URL ${note.href} (a ${previous} and a ${note.kind}). Rename one of them.`,
      );
    }
    seen.set(note.href, note.kind);
  }

  return notes.sort(
    (a, b) => a.topic.join("/").localeCompare(b.topic.join("/")) || a.title.localeCompare(b.title),
  );
}

/** Every note in every subject. */
export function listAllNotes(): NoteSummary[] {
  return listSubjects().flatMap((subject) => listNotes(subject.slug));
}

export function getNote(subject: string, slug: string[]): Note | undefined {
  const subjectName = decode(subject);
  const parts = slug.map(decode);
  if (!subjectDirs().includes(subjectName) || !parts.every(isSafeSegment)) return undefined;

  const base = path.join(CONTENT_ROOT, subjectName, ...parts);
  for (const extension of Object.keys(EXTENSIONS)) {
    const file = base + extension;
    if (fs.existsSync(file) && fs.statSync(file).isFile()) return readNote(subjectName, file);
  }
  return undefined;
}
