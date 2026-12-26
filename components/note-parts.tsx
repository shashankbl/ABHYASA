import Link from "next/link";
import { cacheLife } from "next/cache";
import { NotebookView } from "@/components/notebook-view";
import { SectionLinks } from "@/components/section-links";
import { editHrefs, getChapter, getNote, listChapters, readChapterIntro, readChapterReferences, sectionDeckHref, type NoteSummary, type Section } from "@/lib/content";
import { editingEnabled } from "@/lib/editor";
import { parseReferences, type ReferenceEntry } from "@/lib/academic";
import { renderMarkdown } from "@/lib/mdx";
import { headingsOf, noteHeadings, type Heading } from "@/lib/toc";

/* The parts of a note page, shared by a section's own page and its chapter's deck. */

/**
 * In the margin beside the title: the section's document and notebook (the
 * one being read marked), then date, tags and the download link.
 */
/** Where a section's document is read: its place in its chapter's deck. */
function readHref(note: NoteSummary, section: Section): string | undefined {
  const chapter = listChapters(note.subject).find((c) => c.slug && c.slug === note.topic[0]);
  return chapter ? sectionDeckHref(note.subject, chapter, section) : undefined;
}

export function Marginalia({ note, section }: { note: NoteSummary; section: Section }) {
  return (
    <aside className="marginnote marginalia">
      <p>
        <SectionLinks section={section} currentHref={note.href} docHref={readHref(note, section)} />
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
      <p>
        <a className="download" href={note.downloadHref} download>
          {note.kind === "doc" ? "Download HTML" : "Download .ipynb"}
        </a>
      </p>
      {note.kind === "doc" && editingEnabled() && (
        <p className="edit-only">
          {/* A .slides folder opens at its first slide file. */}
          <Link className="download" href={editHrefs(note)[0]?.edit.replace(/&slide=\d+$/, "") ?? `/edit?path=${encodeURIComponent(note.repoPath)}`}>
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

/**
 * The headings of a chapter's deck, for the left menu: its introduction's, and
 * each section document's (keyed by the section's address), so every entry can
 * link to its own slide.
 */
export async function getDeckHeadings(
  subject: string,
  chapter: string,
): Promise<{ intro: Heading[]; sections: Record<string, Heading[]> }> {
  "use cache";
  cacheLife("max");
  const intro = readChapterIntro(subject, chapter);
  const sections: Record<string, Heading[]> = {};
  for (const section of getChapter(subject, chapter)?.sections ?? []) {
    const note = section.doc ? getNote(subject, section.slug) : undefined;
    if (note?.kind === "doc") sections[section.href] = await noteHeadings(note);
  }
  return { intro: intro ? await headingsOf(intro.body, intro.format) : [], sections };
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
  return <div className="prose">{await renderMarkdown(note.body, note.format, chapterReferences(subject, slug))}</div>;
}

/** The chapter's References list that a section (or introduction) cites from. */
export function chapterReferences(subject: string, slug: string[]): ReferenceEntry[] | undefined {
  const list = slug.length >= 1 ? readChapterReferences(subject, slug[0]) : undefined;
  return list ? parseReferences(list.body) : undefined;
}
