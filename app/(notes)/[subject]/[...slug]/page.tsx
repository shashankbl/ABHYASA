import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cacheLife } from "next/cache";
import { NotebookView } from "@/components/notebook-view";
import { PageFrame } from "@/components/page-frame";
import { SideMenu } from "@/components/side-menu";
import { getNote, getSubject, humanize, listAllNotes, type NoteSummary } from "@/lib/content";
import { renderMarkdown } from "@/lib/mdx";
import { noteHeadings } from "@/lib/toc";

export async function generateStaticParams() {
  return listAllNotes().map(({ subject, slug }) => ({ subject, slug }));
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
  if (!note || !subjectInfo) notFound();

  const crumbs = [
    { label: "Subjects", href: "/" },
    { label: subjectInfo.title, href: subjectInfo.href },
    ...note.topic.map((part) => ({ label: humanize(part) })),
    { label: note.title },
  ];

  return (
    <PageFrame
      crumbs={crumbs}
      menu={
        <SideMenu
          currentSubject={note.subject}
          currentHref={note.href}
          headings={await getHeadings(note.subject, note.slug)}
        />
      }
    >
      <article className="with-margin note">
        <header className="note-header">
          <Marginalia note={note} />
          <h1>{note.title}</h1>
          <p className="byline">
            by <span className="author">{note.author}</span>
          </p>
          {note.description && <p className="note-description">{note.description}</p>}
        </header>
        <NoteBody subject={note.subject} slug={note.slug} />
      </article>
    </PageFrame>
  );
}

/** Date, tags and the download link, written in the margin beside the title. */
function Marginalia({ note }: { note: NoteSummary }) {
  return (
    <aside className="marginnote marginalia">
      <p>
        <span className="label">{note.kind === "doc" ? "Document" : "Notebook"}</span>
        {note.date && (
          <>
            {", "}
            <time dateTime={note.date}>{note.date}</time>
          </>
        )}
      </p>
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
