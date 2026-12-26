import "server-only";
import fs from "node:fs";
import path from "node:path";
import { parse as parseYaml } from "yaml";
import type { Notebook } from "./notebook";
import { sourceSlides } from "./slide-source";
import { DEFAULT_AUTHOR } from "./site";

/**
 * Notes are organized like a book. Every top-level folder under content/ is a
 * subject; each folder inside a subject is a chapter; each note is a section.
 * A section can have a document and any number of notebooks, sharing a file
 * name; a notebook's extra name goes after a dot:
 *
 *   content/
 *   └── machine-learning/                      → /machine-learning
 *       ├── _subject.yml                         (optional: title, description, order)
 *       └── optimization/                        chapter
 *           ├── _chapter.yml                     (optional: title, order)
 *           ├── gradient-descent.mdx           → /machine-learning/optimization/gradient-descent
 *           ├── gradient-descent.ipynb         → …/gradient-descent/notebook
 *           └── gradient-descent.momentum.ipynb → …/gradient-descent/notebook/momentum
 *
 * Sections are ordered by `order:` (frontmatter, or metadata.abhyasa.order in a
 * notebook), then by title; a section's notebooks are listed the unnamed one
 * first, then by order and title. Notes directly in a subject folder are
 * sections without a chapter. Names starting with "." or "_" are skipped, so
 * `_drafts/` stays unpublished; "notebook" can't be a note's or folder's name
 * (it's the notebook URL).
 */

export const CONTENT_ROOT = path.join(process.cwd(), "content");

/** First URL segments that belong to the app, so a subject can't use them. */
const RESERVED_SUBJECTS = new Set(["api", "login", "download", "edit", "help", "favicon.ico", "robots.txt"]);

const EXTENSIONS: Record<string, NoteKind> = {
  ".mdx": "doc",
  ".md": "doc",
  ".ipynb": "notebook",
};

/**
 * A document split into one file per slide: the folder `<section>.slides/`
 * holds `.mdx`/`.md` files, read in name order (`00-title.mdx`,
 * `01-the-idea.mdx`, …) and joined into one document, so it renders, numbers
 * and downloads exactly like a single file. The first file has the
 * frontmatter. Like loose-leaf pages in a binder: one page to take out and
 * edit, one book to read.
 */
export const SLIDES_SUFFIX = ".slides";

export type NoteKind = "doc" | "notebook";

export type Subject = {
  slug: string;
  href: string;
  title: string;
  description?: string;
  order: number;
  /** The collection it sits in, if any (see Group). */
  group?: { slug: string; title: string; href: string };
};

/**
 * A collection of subjects (a "super-note"), such as Mathematics for ML: a
 * top-level folder with a `_group.yml` (title, description, subjects for
 * their order). Each folder inside it is a subject. Subjects keep their own
 * short address (/linear-algebra); the collection's page is /<group>.
 */
export type Group = {
  slug: string;
  href: string;
  title: string;
  description?: string;
  /** Its subjects' slugs, in order. */
  subjects: string[];
};

/** The last URL segment of a section's notebook: /subject/chapter/section/notebook. */
export const NOTEBOOK_SEGMENT = "notebook";

export type NoteSummary = {
  kind: NoteKind;
  /** The section's path under the subject, e.g. ["optimization", "gradient-descent"]. */
  slug: string[];
  /** A notebook's extra name (`section.<variant>.ipynb`); undefined for a document or the section's main notebook. */
  variant?: string;
  /** The file, relative to its subject folder. */
  file: string;
  /** The file's path in the repository, e.g. content/mathematics-for-ml/calculus/limits/epsilon.mdx. */
  repoPath: string;
  subject: string;
  /** The section's page, which shows its document (or, without one, its notebook). */
  sectionHref: string;
  /** This note's own page: the section page for a document, …/notebook[/<variant>] for a notebook. */
  href: string;
  /** Where the downloadable copy lives (.html for documents, .ipynb for notebooks). */
  downloadHref: string;
  title: string;
  author: string;
  description?: string;
  date?: string;
  tags: string[];
  /** Position among its chapter's sections; lower comes first. */
  order?: number;
  /** Folders between the subject and the file; the first is the chapter. */
  topic: string[];
};

export type Section = {
  slug: string[];
  href: string;
  title: string;
  description?: string;
  order: number;
  doc?: NoteSummary;
  /** The section's notebooks: the unnamed one first, then by order and title. */
  notebooks: NoteSummary[];
};

export type Chapter = {
  /** The chapter's folder name; undefined for notes directly in the subject. */
  slug?: string;
  title?: string;
  /** The chapter's id on its subject page. */
  anchor: string;
  order: number;
  sections: Section[];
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
    if (entry.isDirectory()) files.push(...(entry.name.endsWith(SLIDES_SUFFIX) ? [full] : walk(full)));
    else if (path.extname(entry.name) in EXTENSIONS) files.push(full);
  }
  return files.sort();
}

/** The id of a chapter on its subject page, e.g. "chapter-optimization". */
export function chapterAnchor(chapter: string | undefined): string {
  return chapter ? "chapter-" + chapter.toLowerCase().replace(/[^a-z0-9]+/g, "-") : "sections";
}

function asOrder(value: unknown): number | undefined {
  return typeof value === "number" && Number.isFinite(value) ? value : undefined;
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

type Layout = {
  /** Subject slug → its folder, relative to content/ ("calculus" or "mathematics-for-ml/calculus"). */
  subjects: Map<string, string>;
  /** Group slug → its subjects' slugs, in folder order. */
  groups: Map<string, string[]>;
  /** Subject slug → the group it's in. */
  groupOf: Map<string, string>;
};

function isReserved(name: string, where: string): boolean {
  if (!RESERVED_SUBJECTS.has(name.toLowerCase())) return false;
  console.warn(`[abhyasa] ${where} is skipped: "${name}" is a reserved path.`);
  return true;
}

function folders(dir: string): string[] {
  return fs
    .readdirSync(dir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && !isHidden(entry.name))
    .map((entry) => entry.name)
    .sort();
}

/**
 * Where every subject and group is. Top-level folders are subjects, except
 * those with a _group.yml, whose own folders are the subjects. Every subject
 * and group needs a different name, since each gets an address /<name>.
 */
function layout(): Layout {
  const result: Layout = { subjects: new Map(), groups: new Map(), groupOf: new Map() };
  if (!fs.existsSync(CONTENT_ROOT)) return result;
  const claim = (name: string, where: string) => {
    if (result.subjects.has(name) || result.groups.has(name)) {
      throw new Error(`Two folders under content/ are both called "${name}" (${where}). Each subject and group needs its own name.`);
    }
  };
  for (const name of folders(CONTENT_ROOT)) {
    if (isReserved(name, `content/${name}/`)) continue;
    if (fs.existsSync(path.join(CONTENT_ROOT, name, "_group.yml"))) {
      claim(name, `content/${name}/`);
      const members: string[] = [];
      result.groups.set(name, members);
      for (const inner of folders(path.join(CONTENT_ROOT, name))) {
        if (isReserved(inner, `content/${name}/${inner}/`)) continue;
        claim(inner, `content/${name}/${inner}/`);
        result.subjects.set(inner, `${name}/${inner}`);
        result.groupOf.set(inner, name);
        members.push(inner);
      }
    } else {
      claim(name, `content/${name}/`);
      result.subjects.set(name, name);
    }
  }
  return result;
}

function subjectDirs(): string[] {
  return [...layout().subjects.keys()];
}

/** The folder a subject's notes live in. */
export function subjectRoot(slug: string): string {
  const dir = layout().subjects.get(slug);
  if (!dir) throw new Error(`No subject "${slug}" under content/.`);
  return path.join(CONTENT_ROOT, dir);
}

/** A subject's folder as a repository path: content/calculus or content/mathematics-for-ml/calculus. */
export function subjectRepoPath(slug: string): string {
  return `content/${layout().subjects.get(slug) ?? slug}`;
}

/**
 * The site address of a file given by its repository path, or of the
 * chapter's deck for its introduction:
 *   content/[group/]subject/chapter/section.mdx → /subject/chapter/section
 *   content/[group/]subject/chapter/_intro.mdx  → /subject/chapter
 */
export function hrefForRepoPath(repoPath: string): string {
  // A cover's settings: _subject.yml is read on the subject's page, _chapter.yml on the chapter's deck.
  const cover = /^content\/(.+)\/_(subject|chapter)\.yml$/.exec(repoPath);
  if (cover) {
    let folders = cover[1].split("/");
    if (layout().groups.has(folders[0])) folders = folders.slice(1);
    return urlPath(folders);
  }
  let parts = repoPath.replace(/^content\//, "").replace(/\.(mdx|md)$/, "").split("/");
  // A slide file (…/section.slides/02-name.mdx) is read on its section's page.
  const folder = parts.findIndex((part) => part.endsWith(SLIDES_SUFFIX));
  if (folder >= 0) parts = [...parts.slice(0, folder), parts[folder].slice(0, -SLIDES_SUFFIX.length)];
  if (layout().groups.has(parts[0])) parts = parts.slice(1);
  if (parts[parts.length - 1] === CHAPTER_INTRO && parts.length === 3) return urlPath([parts[0], parts[1]]);
  if (parts[parts.length - 1] === CHAPTER_REFERENCES && parts.length === 3) return `${urlPath([parts[0], parts[1]])}#deck-references`;
  // A section has no page of its own: it is read at its place in its chapter's deck.
  if (parts.length === 3 && getChapter(parts[0], parts[1])) {
    return `${urlPath([parts[0], parts[1]])}#${sectionAnchor({ slug: [parts[1], parts[2]] })}`;
  }
  return urlPath(parts);
}

function readMeta(file: string): Record<string, unknown> {
  return fs.existsSync(file) ? asRecord(parseYaml(fs.readFileSync(file, "utf8"))) : {};
}

function readGroup(name: string): Group {
  const meta = readMeta(path.join(CONTENT_ROOT, name, "_group.yml"));
  const members = layout().groups.get(name) ?? [];
  // `subjects:` in _group.yml sets their order; others follow, by title.
  const listed = (Array.isArray(meta.subjects) ? meta.subjects.map(String) : []).filter((slug) => members.includes(slug));
  const rest = members
    .filter((slug) => !listed.includes(slug))
    .map((slug) => ({ slug, title: readSubject(slug).title }))
    .sort((a, b) => a.title.localeCompare(b.title))
    .map(({ slug }) => slug);
  return {
    slug: name,
    href: urlPath([name]),
    title: typeof meta.title === "string" ? meta.title : humanize(name),
    description: typeof meta.description === "string" ? meta.description : undefined,
    subjects: [...listed, ...rest],
  };
}

export function getGroup(slug: string): Group | undefined {
  const name = decode(slug);
  return layout().groups.has(name) ? readGroup(name) : undefined;
}

export function listGroups(): Group[] {
  return [...layout().groups.keys()].map(readGroup);
}

/**
 * What the Notes page shows: every group, and every subject that isn't in
 * one. (Subjects in a group are on the group's page.)
 */
export function listShelf(): ({ kind: "group"; group: Group } | { kind: "subject"; subject: Subject })[] {
  const { groups, groupOf } = layout();
  return [
    ...[...groups.keys()].map((slug) => ({ kind: "group" as const, group: readGroup(slug) })),
    ...listSubjects()
      .filter((subject) => !groupOf.has(subject.slug))
      .map((subject) => ({ kind: "subject" as const, subject })),
  ];
}

function readSubject(name: string): Subject {
  const meta = readMeta(path.join(subjectRoot(name), "_subject.yml"));
  const groupSlug = layout().groupOf.get(name);
  const groupMeta = groupSlug ? readMeta(path.join(CONTENT_ROOT, groupSlug, "_group.yml")) : {};
  return {
    group: groupSlug
      ? { slug: groupSlug, href: urlPath([groupSlug]), title: typeof groupMeta.title === "string" ? groupMeta.title : humanize(groupSlug) }
      : undefined,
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

/** A category of the Notes page: a titled group of subjects and collections. */
export type Category = { title: string; description?: string; subjects: string[] };

/**
 * The categories from content/_categories.yml, each listing subjects and
 * collections in order. Unknown names are skipped with a warning; subjects in
 * no category are left for the caller to list last.
 */
export function listCategories(): Category[] {
  const file = path.join(CONTENT_ROOT, "_categories.yml");
  if (!fs.existsSync(file)) return [];
  // Categories list what the Notes page shows: groups, and subjects outside a group.
  const { groups, groupOf } = layout();
  const known = new Set([...groups.keys(), ...subjectDirs().filter((slug) => !groupOf.has(slug))]);
  const placed = new Set<string>();
  const categories = asRecord(parseYaml(fs.readFileSync(file, "utf8"))).categories;
  if (!Array.isArray(categories)) return [];

  return categories.map((value, i) => {
    const category = asRecord(value);
    const subjects = (Array.isArray(category.subjects) ? category.subjects : []).map(String).filter((name) => {
      if (!known.has(name)) {
        console.warn(`[abhyasa] content/_categories.yml: category ${i + 1} names "${name}", which isn't a subject or collection on the Notes page.`);
        return false;
      }
      if (placed.has(name)) {
        console.warn(`[abhyasa] content/_categories.yml: "${name}" is in more than one category; only the first counts.`);
        return false;
      }
      placed.add(name);
      return true;
    });
    return {
      title: typeof category.title === "string" ? category.title : `Category ${i + 1}`,
      description: typeof category.description === "string" ? category.description : undefined,
      subjects,
    };
  });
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

/** The slide files of a `<section>.slides/` folder, in order. */
function slideFileNames(dir: string): string[] {
  return fs
    .readdirSync(dir, { withFileTypes: true })
    .filter((entry) => entry.isFile() && !isHidden(entry.name) && /\.(mdx|md)$/.test(entry.name))
    .map((entry) => entry.name)
    .sort();
}

/** A slide that doesn't open with a heading or a rule gets a rule, so each file starts a slide. */
function opensSlide(text: string): boolean {
  return /^(?:#{2,3}\s|(?:-{3,}|\*{3,}|_{3,})[ \t]*(?:\r?\n|$))/.test(text);
}

/** A slides folder's files joined into one source: the first whole, the rest without frontmatter. */
function joinSlides(dir: string): { raw: string; format: "mdx" | "md"; files: { name: string; text: string }[] } {
  const files = slideFileNames(dir).map((name, i) => {
    const source = fs.readFileSync(path.join(dir, name), "utf8");
    const text = i === 0 ? source : splitFrontmatter(source).body.replace(/^\s+/, "");
    return { name, text: i === 0 || opensSlide(text) ? text : `---\n\n${text}` };
  });
  const raw = files.map((f) => f.text.replace(/\s+$/, "")).join("\n\n") + "\n";
  return { raw, format: files.some((f) => f.name.endsWith(".mdx")) ? "mdx" : "md", files };
}

/**
 * Where each of a document's slides is edited (in order, matching the parts
 * lib/slides.ts cuts): `{ path, slide }` for a part of a single file, or just
 * `{ path }` for a slide file in a `.slides` folder that is one slide.
 */
export function editTargets(
  note: Pick<NoteSummary, "subject" | "file" | "repoPath">,
): { path: string; slide?: number; after?: string }[] {
  const full = path.join(subjectRoot(note.subject), note.file);
  if (!note.file.endsWith(SLIDES_SUFFIX)) {
    const raw = fs.readFileSync(full, "utf8");
    return sourceSlides(raw, true).map((_, slide) => ({ path: note.repoPath, slide }));
  }
  const files = joinSlides(full).files;
  const names = files.map((f) => f.name);
  return files.flatMap(({ name, text }, i): { path: string; slide?: number; after?: string }[] => {
    const count = sourceSlides(text, i === 0).length;
    const file = `${note.repoPath}/${name}`;
    // A new slide after this file's last slide goes in a file that sorts between it and the next.
    const after = slotAfter(name, names);
    return count <= 1
      ? [{ path: file, after }]
      : Array.from({ length: count }, (_, slide) => ({ path: file, slide, ...(slide === count - 1 ? { after } : {}) }));
  });
}

/**
 * The name prefix for a new slide file right after `name` in a `.slides`
 * folder: "02-the-update-rule.mdx" → "02a" (before "03-…"), then "02b", …;
 * "02a-x.mdx" → "02aa". Like numbering a page 12a to slip it in after page 12.
 */
function slotAfter(name: string, names: string[]): string | undefined {
  const token = /^([0-9]+[a-z]*)/.exec(name)?.[1];
  if (!token) return undefined;
  const next = names[names.indexOf(name) + 1];
  for (const letter of "abcdefghijklmnopqrstuvwxyz") {
    const prefix = token + letter;
    const taken = names.some((other) => other.startsWith(`${prefix}-`) || other.startsWith(`${prefix}.`));
    if (!taken && (!next || `${prefix}-` < next)) return prefix;
  }
  return undefined;
}

/**
 * The editor's addresses for each slide of a document (see editTargets): `edit`
 * opens the slide, and `add` adds a slide right after it (in a `.slides`
 * folder a new file; in a single file a new `##` part, `&insert=N`).
 */
export function editHrefs(note: Pick<NoteSummary, "subject" | "file" | "repoPath">): { edit: string; add?: string }[] {
  const folder = note.file.endsWith(SLIDES_SUFFIX) ? note.repoPath : undefined;
  return editTargets(note).map(({ path: file, slide, after }) => ({
    edit: `/edit?path=${encodeURIComponent(file)}${slide === undefined ? "" : `&slide=${slide}`}`,
    // A slides folder gets a new file; a single file gets a new slide inside it.
    ...(folder
      ? after
        ? { add: `/edit?new=${encodeURIComponent(folder)}&prefix=${after}` }
        : {}
      : { add: `/edit?path=${encodeURIComponent(file)}&insert=${slide ?? 0}` }),
  }));
}

function readNote(subject: string, file: string): Note {
  const relative = path.relative(subjectRoot(subject), file);
  const extension = relative.endsWith(SLIDES_SUFFIX) ? SLIDES_SUFFIX : path.extname(relative);
  const parts = relative.slice(0, -extension.length).split(path.sep);
  const kind = extension === SLIDES_SUFFIX ? "doc" : EXTENSIONS[extension];
  // `section.extra.ipynb` is one more notebook of `section`.
  let name = parts[parts.length - 1];
  let variant: string | undefined;
  const dot = name.indexOf(".");
  if (kind === "notebook" && dot > 0) {
    variant = name.slice(dot + 1);
    name = name.slice(0, dot);
    if (!isSafeSegment(variant)) {
      throw new Error(`${subjectRepoPath(subject)}/${relative}: "${variant}" can't be a notebook's name. Rename the file.`);
    }
  }
  const slug = [...parts.slice(0, -1), name];
  if (slug.includes(NOTEBOOK_SEGMENT)) {
    throw new Error(`${subjectRepoPath(subject)}/${relative}: "${NOTEBOOK_SEGMENT}" can't be a note's or folder's name, it's the notebook URL. Rename it.`);
  }
  const suffix = kind === "notebook" ? [NOTEBOOK_SEGMENT, ...(variant ? [variant] : [])] : [];
  const base = {
    slug,
    variant,
    file: relative,
    repoPath: `${subjectRepoPath(subject)}/${relative.split(path.sep).join("/")}`,
    subject,
    sectionHref: urlPath([subject, ...slug]),
    href: urlPath([subject, ...slug, ...suffix]),
    downloadHref: urlPath(["download", subject, ...slug, ...suffix]),
    topic: slug.slice(0, -1),
  };
  const fallbackTitle = humanize(variant ?? name);
  const slides = extension === SLIDES_SUFFIX ? joinSlides(file) : undefined;
  const raw = slides ? slides.raw : fs.readFileSync(file, "utf8");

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
      order: asOrder(own.order),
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
    format: slides ? slides.format : extension === ".md" ? "md" : "mdx",
    title,
    author: asAuthor(data.author),
    description: typeof data.description === "string" ? data.description : undefined,
    date: asDateString(data.date),
    tags: asTags(data.tags),
    order: asOrder(data.order),
    body: leading && leading[1].trim() === title ? body.slice(leading[0].length) : body,
  };
}

function summarize(note: Note): NoteSummary {
  const { kind, slug, variant, file, repoPath, subject, sectionHref, href, downloadHref, title, author, description, date, tags, order, topic } =
    note;
  return { kind, slug, variant, file, repoPath, subject, sectionHref, href, downloadHref, title, author, description, date, tags, order, topic };
}

const LAST = Number.MAX_SAFE_INTEGER;

function byOrderThenTitle(a: { order?: number; title?: string }, b: { order?: number; title?: string }): number {
  return (a.order ?? LAST) - (b.order ?? LAST) || (a.title ?? "").localeCompare(b.title ?? "");
}

/** Every note in a subject, ordered by topic folder, then order, then title. */
export function listNotes(subject: string): NoteSummary[] {
  const notes = walk(subjectRoot(subject)).map((file) =>
    summarize(readNote(subject, file)),
  );

  // `a.mdx` and `a.md` in the same folder would share one URL. (`a.mdx` and
  // `a.ipynb` are fine: they're one section's document and notebook.)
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

  return notes.sort((a, b) => a.topic.join("/").localeCompare(b.topic.join("/")) || byOrderThenTitle(a, b));
}

/** A chapter's own text, not a section: `_intro.mdx` (or `.md`) in its folder. */
export const CHAPTER_INTRO = "_intro";
/** A chapter's References (`_references.mdx`): one list for all its sections. */
export const CHAPTER_REFERENCES = "_references";

export type ChapterIntro = { body: string; format: "mdx" | "md"; file: string; repoPath: string };

/**
 * The introduction of chapter `chapter` in `subject`, if it has one. Its
 * frontmatter, if any, is dropped; the chapter heading already names it.
 */
export function readChapterIntro(subject: string, chapter: string): ChapterIntro | undefined {
  return readChapterFile(subject, chapter, CHAPTER_INTRO);
}

/**
 * A chapter's References: the one list its sections cite from (`[@key]`),
 * numbered in its order and shown on a slide at the end of the deck.
 */
export function readChapterReferences(subject: string, chapter: string): ChapterIntro | undefined {
  return readChapterFile(subject, chapter, CHAPTER_REFERENCES);
}

function readChapterFile(subject: string, chapter: string, base: string): ChapterIntro | undefined {
  const name = decode(chapter);
  if (!subjectDirs().includes(subject) || !isSafeSegment(name)) return undefined;
  for (const format of ["mdx", "md"] as const) {
    const file = path.join(subjectRoot(subject), name, `${base}.${format}`);
    if (fs.existsSync(file)) {
      const relative = `${name}/${base}.${format}`;
      return { body: splitFrontmatter(fs.readFileSync(file, "utf8")).body, format, file: relative, repoPath: `${subjectRepoPath(subject)}/${relative}` };
    }
  }
  return undefined;
}

function readChapter(subject: string, name: string): { title: string; order?: number } {
  const file = path.join(subjectRoot(subject), name, "_chapter.yml");
  const meta = fs.existsSync(file) ? asRecord(parseYaml(fs.readFileSync(file, "utf8"))) : {};
  return { title: typeof meta.title === "string" ? meta.title : humanize(name), order: asOrder(meta.order) };
}

/**
 * A subject as a book: chapters (its folders) in order, each with its
 * sections in order, each section with its document and/or notebook. Notes
 * directly in the subject folder come first, as sections without a chapter.
 * A chapter folder with no notes yet is listed, with no sections.
 */
export function listChapters(subject: string): Chapter[] {
  const chapters = new Map<string, Chapter>();
  // Every chapter folder counts, even one with only a _chapter.yml so far.
  for (const entry of fs.readdirSync(subjectRoot(subject), { withFileTypes: true })) {
    if (!entry.isDirectory() || isHidden(entry.name)) continue;
    const meta = readChapter(subject, entry.name);
    chapters.set(entry.name, { slug: entry.name, title: meta.title, anchor: chapterAnchor(entry.name), order: meta.order ?? LAST, sections: [] });
  }
  for (const note of listNotes(subject)) {
    const name = note.topic[0];
    let chapter = chapters.get(name ?? "");
    if (!chapter) {
      const meta = name ? readChapter(subject, name) : undefined;
      chapter = { slug: name, title: meta?.title, anchor: chapterAnchor(name), order: meta?.order ?? LAST, sections: [] };
      chapters.set(name ?? "", chapter);
    }
    const key = note.slug.join("/");
    let section = chapter.sections.find((s) => s.slug.join("/") === key);
    if (!section) {
      section = { slug: note.slug, href: note.sectionHref, title: note.title, order: LAST, notebooks: [] };
      chapter.sections.push(section);
    }
    if (note.kind === "doc") section.doc = note;
    else section.notebooks.push(note);
  }

  for (const chapter of chapters.values()) {
    for (const section of chapter.sections) {
      section.notebooks.sort((a, b) => Number(Boolean(a.variant)) - Number(Boolean(b.variant)) || byOrderThenTitle(a, b));
      // A section is named, described and placed by its document when it has
      // one, otherwise by its first notebook.
      const primary = section.doc ?? section.notebooks[0];
      section.title = primary.title;
      section.description = primary.description;
      section.order = primary.order ?? LAST;
    }
    chapter.sections.sort(byOrderThenTitle);
  }
  return [...chapters.values()].sort(
    (a, b) => Number(Boolean(a.slug)) - Number(Boolean(b.slug)) || byOrderThenTitle(a, b),
  );
}

function findSection(subject: string, key: string): Section | undefined {
  for (const chapter of listChapters(subject)) {
    const section = chapter.sections.find((s) => s.slug.join("/") === key);
    if (section) return section;
  }
  return undefined;
}

/** The section at `slug` (its document and notebooks), if there is one. */
export function getSection(subject: string, slug: string[]): Section | undefined {
  const name = decode(subject);
  return subjectDirs().includes(name) ? findSection(name, slug.map(decode).join("/")) : undefined;
}

/**
 * The note a URL path points at: …/section is the section's document (or its
 * first notebook, if it has no document); …/section/notebook is its main
 * notebook and …/section/notebook/<name> the notebook `section.<name>.ipynb`.
 */
export function getNote(subject: string, slug: string[]): Note | undefined {
  const subjectName = decode(subject);
  const parts = slug.map(decode);
  if (!subjectDirs().includes(subjectName) || !parts.every(isSafeSegment)) return undefined;

  const at = parts.lastIndexOf(NOTEBOOK_SEGMENT);
  const onNotebook = at > 0 && at >= parts.length - 2;
  const section = findSection(subjectName, (onNotebook ? parts.slice(0, at) : parts).join("/"));
  if (!section) return undefined;
  const summary = onNotebook
    ? section.notebooks.find((notebook) => notebook.variant === parts[at + 1])
    : (section.doc ?? section.notebooks[0]);
  return summary ? readNote(subjectName, path.join(subjectRoot(subjectName), summary.file)) : undefined;
}

/** The URL path of a note under its subject, e.g. ["optimization", "gradient-descent", "notebook"]. */
function notePath(note: NoteSummary): string[] {
  return note.kind === "notebook" ? [...note.slug, NOTEBOOK_SEGMENT, ...(note.variant ? [note.variant] : [])] : note.slug;
}

/** Every URL path (under its subject) that shows a note: each section, and each notebook. */
/**
 * A chapter is a slide deck: its introduction, then every section's document
 * (or first notebook), at /<subject>/<chapter>. A subject is a collection of
 * decks.
 */
export function chapterHref(subject: string, chapter: string): string {
  return urlPath([subject, chapter]);
}

/** A section's id in its chapter's deck, e.g. "section-gradient-descent". */
/** A chapter's number in its subject (1, 2, …; 0 for sections outside any chapter), as the menu shows it. */
export function chapterNumber(subject: string, chapterSlug: string | undefined): number {
  if (!chapterSlug) return 0;
  return listChapters(subject).filter((c) => c.slug).findIndex((c) => c.slug === chapterSlug) + 1;
}

/** A section's number as the menu shows it: "<chapter>.<n>" (or "<n>" outside a chapter). */
export function sectionNumber(subject: string, chapter: Chapter | undefined, sectionHref: string): string {
  const n = (chapter?.sections.findIndex((s) => s.href === sectionHref) ?? -1) + 1;
  if (n === 0) return "";
  const c = chapterNumber(subject, chapter?.slug);
  return c ? `${c}.${n}` : String(n);
}

/** A slide's header line: notes | "<n>. chapter" | "<n.m> section", numbered as in the menu. */
export function slideCrumbs(
  subject: string,
  chapter: Chapter | undefined,
  section?: { href: string; title: string } | string,
): string {
  const info = getSubject(subject);
  const c = chapterNumber(subject, chapter?.slug);
  const chapterPart = chapter?.title ? (c ? `${c}. ${chapter.title}` : chapter.title) : undefined;
  let sectionPart: string | undefined;
  if (typeof section === "string") sectionPart = section;
  else if (section) {
    const n = sectionNumber(subject, chapter, section.href);
    sectionPart = n ? `${n} ${section.title}` : section.title;
  }
  return [info?.title, chapterPart, sectionPart].filter(Boolean).join(" | ");
}

/** Anchors in a chapter's deck for its cover and overview slides (the menu links to them). */
export const DECK_COVER = "deck-cover";
export const DECK_OVERVIEW = "deck-overview";

export function sectionAnchor(section: { slug: string[] }): string {
  return "section-" + section.slug.slice(1).join("-").toLowerCase().replace(/[^a-z0-9]+/g, "-");
}

/**
 * Where a section is read: its place in the chapter's deck, or its own page
 * (outside a chapter, or a section that is only notebooks).
 */
export function sectionDeckHref(subject: string, chapter: Chapter, section: Section): string {
  return chapter.slug && section.doc ? `${chapterHref(subject, chapter.slug)}#${sectionAnchor(section)}` : section.href;
}

/** The chapter `chapter` of `subject`, unless a section has that address. */
export function getChapter(subject: string, chapter: string): Chapter | undefined {
  const name = decode(subject);
  const slug = decode(chapter);
  if (!subjectDirs().includes(name) || !isSafeSegment(slug) || findSection(name, slug)) return undefined;
  return listChapters(name).find((c) => c.slug === slug);
}

/** Every chapter deck, for generateStaticParams. */
export function chapterPaths(): { subject: string; slug: string[] }[] {
  return listSubjects().flatMap(({ slug: subject }) =>
    listChapters(subject)
      .filter((chapter) => chapter.slug && getChapter(subject, chapter.slug))
      .map((chapter) => ({ subject, slug: [chapter.slug!] })),
  );
}

export function notePaths(): { subject: string; slug: string[] }[] {
  return listSubjects().flatMap(({ slug: subject }) =>
    listChapters(subject).flatMap((chapter) =>
      chapter.sections.flatMap((section) => [
        { subject, slug: section.slug },
        ...section.notebooks.map((notebook) => ({ subject, slug: notePath(notebook) })),
      ]),
    ),
  );
}
