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

/** A pencil: open this document in the editor. Shown in edit mode only. */
function PencilIcon() {
  return (
    <svg className="section-icon" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M5 19h3.5L18.5 9a2 2 0 0 0-3.5-3.5L5 15.5V19Z" />
      <path d="M13.5 7l3.5 3.5" />
    </svg>
  );
}

/** The editor's address for a document, from its file under the subject folder. */
function editHref(note: NoteSummary): string {
  return `/edit?path=${encodeURIComponent(note.repoPath)}`;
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

function NoteLink({ note, label, currentHref, href }: { note: NoteSummary; label: string; currentHref?: string; href?: string }) {
  return (
    <Link
      href={href ?? note.href}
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
export function SectionLinks({
  section,
  currentHref,
  docHref,
  editable = false,
}: {
  section: Section;
  currentHref?: string;
  /** Where the document is read (its place in the chapter's deck; sections have no page of their own). */
  docHref?: string;
  /** Add a pencil to open the document in the editor (shown only in edit mode). */
  editable?: boolean;
}) {
  const many = section.notebooks.length > 1;
  return (
    <span className="section-links">
      {section.doc ? <NoteLink note={section.doc} label="Document" currentHref={currentHref} href={docHref} /> : <Missing kind="document" />}
      {section.notebooks.length === 0 && <Missing kind="notebook" />}
      {section.notebooks.map((notebook) => (
        <NoteLink
          key={notebook.href}
          note={notebook}
          label={many || notebook.variant ? `Notebook: ${notebook.title}` : "Notebook"}
          currentHref={currentHref}
        />
      ))}
      {editable && section.doc && (
        <Link
          href={editHref(section.doc)}
          className="section-link edit-only"
          title={`Edit ${section.title}`}
          aria-label={`Edit ${section.title}`}
        >
          <PencilIcon />
        </Link>
      )}
    </span>
  );
}

/** An arrow into a tray: download. */
function DownloadIcon() {
  return (
    <svg className="section-icon" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 3.5v11M7.5 10l4.5 4.5 4.5-4.5" />
      <path d="M4.5 15.5v4.75h15V15.5" />
    </svg>
  );
}

/**
 * Beside a section in the left menu: its notebooks (each its own page) and
 * the download of its document, since a section has no page of its own.
 */
export function SectionTools({ section, currentHref }: { section: Section; currentHref?: string }) {
  if (section.notebooks.length === 0 && !section.doc) return null;
  const many = section.notebooks.length > 1;
  return (
    <span className="section-links menu-section-tools">
      {section.notebooks.map((notebook) => (
        <NoteLink
          key={notebook.href}
          note={notebook}
          label={many || notebook.variant ? `Notebook: ${notebook.title}` : "Notebook"}
          currentHref={currentHref}
        />
      ))}
      {section.doc && (
        <a className="section-link" href={section.doc.downloadHref} download title="Download HTML" aria-label="Download HTML">
          <DownloadIcon />
        </a>
      )}
    </span>
  );
}
