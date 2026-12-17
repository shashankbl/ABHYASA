"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";

/** `modified` is an ISO timestamp or a YYYY-MM-DD date (see lib/modified.ts). */
export type Folder = { slug: string; href: string; title: string; modified?: string };

/** A stage of the study path: its subjects can be studied side by side. */
export type PathStage = { title: string; description?: string; subjects: string[] };

type Sort = "path" | "name" | "modified";
const SORTS: { value: Sort; label: string }[] = [
  { value: "path", label: "Study order" },
  { value: "name", label: "Name" },
  { value: "modified", label: "Modified" },
];

/** The reader's choice, kept in the browser like the theme. */
const STORAGE_KEY = "abhyasa-notes-sort";
const DEFAULT_SORT: Sort = "path";
const CHANGE = "abhyasa-notes-sort";

function currentSort(): Sort {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    return saved === "name" || saved === "modified" ? saved : DEFAULT_SORT;
  } catch {
    return DEFAULT_SORT;
  }
}

function setSort(sort: Sort) {
  try {
    localStorage.setItem(STORAGE_KEY, sort);
  } catch {
    // Private mode: the choice lasts until the page is left.
  }
  window.dispatchEvent(new Event(CHANGE));
}

function subscribeSort(onChange: () => void) {
  window.addEventListener(CHANGE, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(CHANGE, onChange);
    window.removeEventListener("storage", onChange);
  };
}

const byName = (a: Folder, b: Folder) => a.title.localeCompare(b.title);

/** Newest first; folders without a date go last; ties by name. */
const byModified = (a: Folder, b: Folder) =>
  (b.modified ?? "").localeCompare(a.modified ?? "") || byName(a, b);

/** A folder, drawn large: a tab, a body, and the line where the flap folds. */
function FolderIcon() {
  return (
    <svg className="dir-icon" viewBox="0 0 64 52" aria-hidden focusable="false">
      <path
        className="dir-icon-body"
        d="M4 9a4 4 0 0 1 4-4h15l6 6h27a4 4 0 0 1 4 4v29a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4Z"
      />
      <path className="dir-icon-flap" d="M4 19h56" />
    </svg>
  );
}

function Tile({ folder }: { folder: Folder }) {
  return (
    <li>
      <Link href={folder.href} className="dir-tile">
        <FolderIcon />
        <span className="dir-tile-name">{folder.title}</span>
        <span className="dir-tile-date">
          {folder.modified ? (
            <>
              <span className="sr-only">Modified </span>
              <time dateTime={folder.modified}>{folder.modified.slice(0, 10)}</time>
            </>
          ) : (
            "—"
          )}
        </span>
      </Link>
    </li>
  );
}

/**
 * The study path: stages one after another, each a row of folders that can be
 * studied in parallel. Subjects in no stage come last, unplaced.
 */
function StudyPath({ folders, stages }: { folders: Folder[]; stages: PathStage[] }) {
  const bySlug = new Map(folders.map((folder) => [folder.slug, folder]));
  const placed = new Set(stages.flatMap((stage) => stage.subjects));
  const rest = folders.filter((folder) => !placed.has(folder.slug)).sort(byName);
  const rows = [
    ...stages.map((stage, i) => ({ ...stage, number: `Stage ${i + 1}` })),
    ...(rest.length ? [{ title: "Not yet placed", number: "", description: undefined, subjects: rest.map((f) => f.slug) }] : []),
  ].filter((row) => row.subjects.length > 0);

  return (
    <ol className="study-path">
      {rows.map((row) => (
        <li key={row.title} className="stage">
          <div className="stage-label">
            {row.number && <span className="stage-number">{row.number}</span>}
            <span className="stage-title">{row.title}</span>
            {row.description && <span className="stage-description">{row.description}</span>}
            {row.number && row.subjects.length > 1 && <span className="stage-parallel">In parallel</span>}
          </div>
          <ul className="dir-grid">
            {row.subjects.map((slug) => {
              const folder = bySlug.get(slug);
              return folder ? <Tile key={slug} folder={folder} /> : null;
            })}
          </ul>
        </li>
      ))}
    </ol>
  );
}

/** The "Notes" heading with a Study order / Name / Modified switch, and the folders in that order. */
export function FolderGrid({ folders, stages }: { folders: Folder[]; stages: PathStage[] }) {
  // The server renders the default; the browser applies a saved choice.
  const sort = useSyncExternalStore(subscribeSort, currentSort, () => DEFAULT_SORT);

  return (
    <>
      <div className="section-heading-row">
        <h2 className="section-heading">Notes</h2>
        <div className="sort-switch" role="group" aria-label="Sort notes by">
          <span className="sort-label" aria-hidden>
            Sort
          </span>
          {SORTS.map(({ value, label }) => (
            <button key={value} type="button" aria-pressed={sort === value} onClick={() => setSort(value)}>
              {label}
            </button>
          ))}
        </div>
      </div>
      {sort === "path" ? (
        <StudyPath folders={folders} stages={stages} />
      ) : (
        <ul className="dir-grid">
          {[...folders].sort(sort === "modified" ? byModified : byName).map((folder) => (
            <Tile key={folder.slug} folder={folder} />
          ))}
        </ul>
      )}
    </>
  );
}
