"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";

/** `modified` is an ISO timestamp or a YYYY-MM-DD date (see lib/modified.ts). */
export type Folder = {
  slug: string;
  href: string;
  title: string;
  modified?: string;
  /** For a collection of subjects (a group): how many it holds. */
  subjects?: number;
};

/** A category of the Notes page: a titled group of subjects and collections. */
export type FolderCategory = { title: string; description?: string; subjects: string[] };

type Sort = "categories" | "name";
const SORTS: { value: Sort; label: string }[] = [
  { value: "categories", label: "Categories" },
  { value: "name", label: "Name" },
];

/** The reader's choice, kept in the browser like the theme. */
const STORAGE_KEY = "abhyasa-notes-sort";
const DEFAULT_SORT: Sort = "categories";
const CHANGE = "abhyasa-notes-sort";

function currentSort(): Sort {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    return saved === "name" ? saved : DEFAULT_SORT;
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

/** A collection: two folders stacked, in the accent colour. */
function CollectionIcon() {
  return (
    <svg className="dir-icon" viewBox="0 0 64 52" aria-hidden focusable="false">
      <path className="dir-icon-back" d="M10 5a4 4 0 0 1 4-4h12l5 5h25a4 4 0 0 1 4 4v3" />
      <path
        className="dir-icon-body"
        d="M4 13a4 4 0 0 1 4-4h15l6 6h27a4 4 0 0 1 4 4v25a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4Z"
      />
      <path className="dir-icon-flap" d="M4 22h56" />
    </svg>
  );
}

function Tile({ folder }: { folder: Folder }) {
  const group = folder.subjects !== undefined;
  return (
    <li>
      <Link href={folder.href} className={group ? "dir-tile dir-tile-group" : "dir-tile"}>
        {group ? <CollectionIcon /> : <FolderIcon />}
        <span className="dir-tile-name">{folder.title}</span>
        {group && (
          <span className="dir-tile-count">
            {folder.subjects} {folder.subjects === 1 ? "subject" : "subjects"}
          </span>
        )}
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

/** The folders grouped by category, each category a titled row. Folders in none come last, under "Other". */
function Categories({ folders, categories }: { folders: Folder[]; categories: FolderCategory[] }) {
  const bySlug = new Map(folders.map((folder) => [folder.slug, folder]));
  const placed = new Set(categories.flatMap((category) => category.subjects));
  const rest = folders.filter((folder) => !placed.has(folder.slug)).sort(byName);
  const rows = [
    ...categories,
    ...(rest.length ? [{ title: "Other", description: undefined, subjects: rest.map((f) => f.slug) }] : []),
  ];

  return (
    <ol className="categories">
      {rows.map((row) => (
        <li key={row.title} className="category">
          <div className="category-label">
            <h3 className="category-title">{row.title}</h3>
            {row.description && <p className="category-description">{row.description}</p>}
          </div>
          {row.subjects.length === 0 ? (
            <p className="empty">No subjects yet.</p>
          ) : (
            <ul className="dir-grid">
              {row.subjects.map((slug) => {
                const folder = bySlug.get(slug);
                return folder ? <Tile key={slug} folder={folder} /> : null;
              })}
            </ul>
          )}
        </li>
      ))}
    </ol>
  );
}

/** The "Notes" heading with a Categories / Name switch, and the folders in that order. */
export function FolderGrid({ folders, categories }: { folders: Folder[]; categories: FolderCategory[] }) {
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
      {sort === "categories" ? (
        <Categories folders={folders} categories={categories} />
      ) : (
        <ul className="dir-grid">
          {[...folders].sort(byName).map((folder) => (
            <Tile key={folder.slug} folder={folder} />
          ))}
        </ul>
      )}
    </>
  );
}

/** A plain grid of folders, in the order given (a collection's page). */
export function DirGrid({ folders }: { folders: Folder[] }) {
  return (
    <ul className="dir-grid">
      {folders.map((folder) => (
        <Tile key={folder.slug} folder={folder} />
      ))}
    </ul>
  );
}
