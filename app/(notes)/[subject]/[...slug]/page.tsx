import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cacheLife } from "next/cache";
import { NoteMeta } from "@/components/note-meta";
import { NotebookView } from "@/components/notebook-view";
import { getNote, getSubject, humanize, listAllNotes } from "@/lib/content";
import { renderMarkdown } from "@/lib/mdx";

export async function generateStaticParams() {
  return listAllNotes().map(({ subject, slug }) => ({ subject, slug }));
}

export async function generateMetadata({ params }: PageProps<"/[subject]/[...slug]">): Promise<Metadata> {
  const { subject, slug } = await params;
  const note = getNote(subject, slug);
  return note ? { title: note.title, description: note.description } : {};
}

export default async function NotePage({ params }: PageProps<"/[subject]/[...slug]">) {
  const { subject, slug } = await params;
  const note = getNote(subject, slug);
  const subjectInfo = getSubject(subject);
  if (!note || !subjectInfo) notFound();

  return (
    <article className="note">
      <nav className="breadcrumbs" aria-label="Breadcrumb">
        <Link href="/">Subjects</Link>
        <span aria-hidden>/</span>
        <Link href={subjectInfo.href}>{subjectInfo.title}</Link>
        {note.topic.map((part) => (
          <span key={part}>
            <span aria-hidden>/ </span>
            {humanize(part)}
          </span>
        ))}
      </nav>

      <header className="note-header">
        <h1>{note.title}</h1>
        {note.description && <p className="muted">{note.description}</p>}
        <div className="note-header-row">
          <NoteMeta note={note} />
          <a className="download" href={note.downloadHref} download>
            {note.kind === "doc" ? "Download HTML" : "Download .ipynb"}
          </a>
        </div>
      </header>

      <NoteBody subject={note.subject} slug={note.slug} />
    </article>
  );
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
