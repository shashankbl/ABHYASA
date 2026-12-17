import "server-only";
import { execFileSync } from "node:child_process";
import path from "node:path";
import { CONTENT_ROOT, getGroup, listNotes, subjectRoot } from "./content";

/**
 * When a subject folder was last modified, worked out at build time: an ISO
 * timestamp from git (so folders changed on the same day still sort), or a
 * YYYY-MM-DD date from the notes. Show the first ten characters.
 *
 * File timestamps can't be trusted: a fresh clone (every Vercel build) stamps
 * every file with the clone time. So, in order:
 *
 * 1. the date of the last git commit that touched the folder;
 * 2. if git isn't available, or the clone is shallow and that commit is cut
 *    off (Vercel clones only recent history unless VERCEL_DEEP_CLONE=true),
 *    the newest `date` among the folder's notes;
 * 3. otherwise nothing, and the page shows a dash.
 */

const REPO_ROOT = process.cwd();

function git(args: string[]): string | undefined {
  try {
    return execFileSync("git", args, { cwd: REPO_ROOT, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
  } catch {
    return undefined;
  }
}

let shallow: boolean | undefined;

/**
 * True if `hash` is where a shallow clone's history stops. Such a commit shows
 * no parents, so a folder's "last change" there may really be older history
 * this clone doesn't have. (A full clone's root commit also has no parents,
 * but there the date is real.)
 */
function atShallowBoundary(hash: string): boolean {
  shallow ??= git(["rev-parse", "--is-shallow-repository"]) === "true";
  if (!shallow) return false;
  const parents = git(["rev-list", "--parents", "-n", "1", hash])?.split(" ").length ?? 1;
  return parents <= 1;
}

function fromGit(folder: string): string | undefined {
  const out = git(["log", "-1", "--format=%H %ct", "--", path.relative(REPO_ROOT, folder)]);
  if (!out) return undefined;
  const [hash, seconds] = out.split(" ");
  if (atShallowBoundary(hash)) return undefined;
  const time = new Date(Number(seconds) * 1000);
  return Number.isNaN(time.getTime()) ? undefined : time.toISOString();
}

function fromNotes(subject: string): string | undefined {
  const dates = listNotes(subject)
    .map((note) => note.date)
    .filter((date): date is string => typeof date === "string" && /^\d{4}-\d{2}-\d{2}/.test(date))
    .map((date) => date.slice(0, 10))
    .sort();
  return dates.at(-1);
}

export function subjectModified(subject: string): string | undefined {
  return fromGit(subjectRoot(subject)) ?? fromNotes(subject);
}

/** A group's date: its folder's last commit, else the newest date among its subjects. */
export function groupModified(slug: string): string | undefined {
  const group = getGroup(slug);
  if (!group) return undefined;
  return (
    fromGit(path.join(CONTENT_ROOT, slug)) ??
    group.subjects
      .map(fromNotes)
      .filter((date): date is string => Boolean(date))
      .sort()
      .at(-1)
  );
}
