import Link from "next/link";
import type { NoteSummary, Section } from "@/lib/content";

/** A page with a folded corner and lines of text. */
function DocumentIcon() {
  return (
    <svg className="section-icon" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M6 2.75h8.25L19.25 7.75v13.5H6z" />
      <path d="M14 2.75v5.25h5.25" />
      <path d="M9 12h7M9 15h7M9 18h4.5" />
    </svg>
  );
}

/** A spiral-bound notebook with a code cell on it. */
function NotebookIcon() {
  return (
    <svg className="section-icon" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M6.5 2.75h12.75v18.5H6.5z" />
      <path d="M4 6.5h4.5M4 12h4.5M4 17.5h4.5" />
      <path d="M13 9.5l-2.5 2.5 2.5 2.5M15.5 9.5l2.5 2.5-2.5 2.5" />
    </svg>
  );
}

function NoteLink({ note, label, currentHref }: { note: NoteSummary; label: string; currentHref?: string }) {
  return (
    <Link
      href={note.href}
      className="section-link"
      title={label}
      aria-label={label}
      aria-current={note.href === currentHref ? "page" : undefined}
    >
      {note.kind === "doc" ? <DocumentIcon /> : <NotebookIcon />}
    </Link>
  );
}

/** A greyed icon where a section has no document (or no notebook) yet, so the icons line up down a list. */
function Missing({ kind }: { kind: "document" | "notebook" }) {
  return (
    <span className="section-link missing" title={`No ${kind} yet`}>
      {kind === "document" ? <DocumentIcon /> : <NotebookIcon />}
      <span className="sr-only">No {kind} yet</span>
    </span>
  );
}

/**
 * Icons next to a section: its document, then each of its notebooks. Each
 * names its note on hover; `currentHref` marks the one being read.
 */
export function SectionLinks({ section, currentHref }: { section: Section; currentHref?: string }) {
  const many = section.notebooks.length > 1;
  return (
    <span className="section-links">
      {section.doc ? <NoteLink note={section.doc} label="Document" currentHref={currentHref} /> : <Missing kind="document" />}
      {section.notebooks.length === 0 && <Missing kind="notebook" />}
      {section.notebooks.map((notebook) => (
        <NoteLink
          key={notebook.href}
          note={notebook}
          label={many || notebook.variant ? `Notebook: ${notebook.title}` : "Notebook"}
          currentHref={currentHref}
        />
      ))}
    </span>
  );
}
