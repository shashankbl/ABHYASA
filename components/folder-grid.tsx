"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";

/** `modified` is an ISO timestamp or a YYYY-MM-DD date (see lib/modified.ts). */
export type Folder = { slug: string; href: string; title: string; modified?: string };

type Sort = "name" | "modified";
const SORTS: { value: Sort; label: string }[] = [
  { value: "name", label: "Name" },
  { value: "modified", label: "Modified" },
];

/** The reader's choice, kept in the browser like the theme. */
const STORAGE_KEY = "abhyasa-notes-sort";
const DEFAULT_SORT: Sort = "name";
const CHANGE = "abhyasa-notes-sort";

function currentSort(): Sort {
  try {
    return localStorage.getItem(STORAGE_KEY) === "modified" ? "modified" : "name";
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

/** The "Notes" heading with a Name / Modified switch, and the folders in that order. */
export function FolderGrid({ folders }: { folders: Folder[] }) {
  // The server renders by name; the browser applies a saved choice.
  const sort = useSyncExternalStore(subscribeSort, currentSort, () => DEFAULT_SORT);
  const sorted = [...folders].sort(sort === "modified" ? byModified : byName);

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
      <ul className="dir-grid">
        {sorted.map((folder) => (
          <li key={folder.slug}>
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
        ))}
      </ul>
    </>
  );
}
