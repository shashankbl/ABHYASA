import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cacheLife } from "next/cache";
import { NotebookView } from "@/components/notebook-view";
import { PageFrame } from "@/components/page-frame";
import { PresentButtons } from "@/components/present-buttons";
import { SectionLinks } from "@/components/section-links";
import { SideMenu } from "@/components/side-menu";
import {
  getNote,
  getSection,
  getSubject,
  humanize,
  listChapters,
  notePaths,
  type NoteSummary,
  type Section,
} from "@/lib/content";
import { editingEnabled } from "@/lib/editor";
import { renderMarkdown } from "@/lib/mdx";
import { citation } from "@/lib/site";
import { noteHeadings } from "@/lib/toc";

export async function generateStaticParams() {
  return notePaths();
}

export async function generateMetadata({ params }: PageProps<"/[subject]/[...slug]">): Promise<Metadata> {
  const { subject, slug } = await params;
  const note = getNote(subject, slug);
  return note ? { title: note.title, description: note.description, authors: [{ name: note.author }] } : {};
}

export default async function NotePage({ params }: PageProps<"/[subject]/[...slug]">) {
  const { subject, slug } = await params;
  const note = getNote(subject, slug);
  const subjectInfo = getSubject(subject);
  const section = note && getSection(note.subject, note.slug);
  if (!note || !subjectInfo || !section) notFound();

  const chapter = listChapters(note.subject).find((c) => c.slug && c.slug === note.topic[0]);
  // At …/section/notebook[/<name>] (rather than a notebook-only section's own address).
  const viewingNotebookPage = slug.length > section.slug.length;
  const crumbs = [
    { label: "Notes", href: "/" },
    ...(subjectInfo.group ? [{ label: subjectInfo.group.title, href: subjectInfo.group.href }] : []),
    { label: subjectInfo.title, href: subjectInfo.href },
    ...(chapter ? [{ label: chapter.title ?? humanize(chapter.slug!), href: `${subjectInfo.href}#${chapter.anchor}` }] : []),
    ...note.topic.slice(1).map((part) => ({ label: humanize(part) })),
    { label: section.title, href: section.href },
    ...(viewingNotebookPage ? [{ label: note.variant ? note.title : "Notebook" }] : []),
  ];

  return (
    <PageFrame
      crumbs={crumbs}
      menu={
        <SideMenu subject={note.subject} currentHref={section.href} headings={await getHeadings(note.subject, slug)} />
      }
    >
      <article
        className="with-margin note"
        data-slides
        data-edit-path={note.kind === "doc" && editingEnabled() ? note.repoPath : undefined}
      >
        <header className="note-header">
          <Marginalia note={note} section={section} />
          <h1>{note.title}</h1>
          <p className="byline">
            by <span className="author">{note.author}</span>
          </p>
          {note.description && (
            <p className="note-description">
              <span className="abstract-label">Abstract.</span>
              {note.description}
            </p>
          )}
        </header>
        {/* The URL path, not the section's: …/notebook must render the notebook. */}
        <NoteBody subject={note.subject} slug={slug} />
        <p className="cite-as">
          <span className="cite-label">Cite as</span>
          {citation(note)}
        </p>
      </article>
    </PageFrame>
  );
}

/**
 * In the margin beside the title: the section's document and notebook (the
 * one being read marked), then date, tags and the download link.
 */
function Marginalia({ note, section }: { note: NoteSummary; section: Section }) {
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
      <p>
        <PresentButtons />
      </p>
      <p>
        <a className="download" href={note.downloadHref} download>
          {note.kind === "doc" ? "Download HTML" : "Download .ipynb"}
        </a>
      </p>
      {note.kind === "doc" && editingEnabled() && (
        <p className="edit-only">
          <Link className="download" href={`/edit?path=${encodeURIComponent(note.repoPath)}`}>
            Edit
          </Link>
        </p>
      )}
    </aside>
  );
}

async function getHeadings(subject: string, slug: string[]) {
  "use cache";
  cacheLife("max");
  const note = getNote(subject, slug);
  return note ? noteHeadings(note) : [];
}

/** The rendered note. Compiled once at build time and kept. */
async function NoteBody({ subject, slug }: { subject: string; slug: string[] }) {
  "use cache";
  cacheLife("max");

  const note = getNote(subject, slug);
  if (!note) return null;
  if (note.kind === "notebook") {
    return <NotebookView notebook={note.notebook} title={note.title} />;
  }
  return <div className="prose">{await renderMarkdown(note.body, note.format)}</div>;
}
