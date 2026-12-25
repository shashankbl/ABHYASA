import Link from "next/link";
import { cacheLife } from "next/cache";
import { NotebookView } from "@/components/notebook-view";
import { PresentButtons } from "@/components/present-buttons";
import { SectionLinks } from "@/components/section-links";
import { editHrefs, getNote, type NoteSummary, type Section } from "@/lib/content";
import { editingEnabled } from "@/lib/editor";
import { renderMarkdown } from "@/lib/mdx";
import { noteHeadings } from "@/lib/toc";

/* The parts of a note page, shared by a section's own page and its chapter's deck. */

/**
 * In the margin beside the title: the section's document and notebook (the
 * one being read marked), the Present buttons, then date, tags and the download link.
 */
export function Marginalia({ note, section, present = true }: { note: NoteSummary; section: Section; present?: boolean }) {
  return (
    <aside className="marginnote marginalia">
      <p>
        <SectionLinks section={section} currentHref={note.href} />
      </p>
      {note.date && (
        <p>
          <time dateTime={note.date}>{note.date}</time>
        </p>
      )}
      {note.tags.length > 0 && (
        <p className="tags">
          {note.tags.map((tag) => (
            <span key={tag} className="tag">
              {tag}
            </span>
          ))}
        </p>
      )}
      {/* Starts the slides; one per page (a chapter's deck has it on its title). */}
      {present && (
        <p>
          <PresentButtons />
        </p>
      )}
      <p>
        <a className="download" href={note.downloadHref} download>
          {note.kind === "doc" ? "Download HTML" : "Download .ipynb"}
        </a>
      </p>
      {note.kind === "doc" && editingEnabled() && (
        <p className="edit-only">
          {/* A .slides folder opens at its first slide file. */}
          <Link className="download" href={editHrefs(note)[0]?.replace(/&slide=\d+$/, "") ?? `/edit?path=${encodeURIComponent(note.repoPath)}`}>
            Edit
          </Link>
        </p>
      )}
    </aside>
  );
}

export async function getHeadings(subject: string, slug: string[]) {
  "use cache";
  cacheLife("max");
  const note = getNote(subject, slug);
  return note ? noteHeadings(note) : [];
}

/** The rendered note. Compiled once at build time and kept. */
export async function NoteBody({ subject, slug }: { subject: string; slug: string[] }) {
  "use cache";
  cacheLife("max");

  const note = getNote(subject, slug);
  if (!note) return null;
  if (note.kind === "notebook") {
    return <NotebookView notebook={note.notebook} title={note.title} />;
  }
  return <div className="prose">{await renderMarkdown(note.body, note.format)}</div>;
}
