import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { NoteMeta } from "@/components/note-meta";
import { getSubject, humanize, listNotes, listSubjects, type NoteSummary } from "@/lib/content";

export async function generateStaticParams() {
  return listSubjects().map(({ slug }) => ({ subject: slug }));
}

export async function generateMetadata({ params }: PageProps<"/[subject]">): Promise<Metadata> {
  const subject = getSubject((await params).subject);
  return subject ? { title: subject.title, description: subject.description } : {};
}

export default async function SubjectPage({ params }: PageProps<"/[subject]">) {
  const subject = getSubject((await params).subject);
  if (!subject) notFound();

  // Group notes by their topic folder; notes at the subject's top level come first.
  const topics = new Map<string, NoteSummary[]>();
  for (const note of listNotes(subject.slug)) {
    const key = note.topic.join("/");
    topics.set(key, [...(topics.get(key) ?? []), note]);
  }

  return (
    <>
      <nav className="breadcrumbs" aria-label="Breadcrumb">
        <Link href="/">Subjects</Link>
      </nav>
      <section className="intro">
        <h1>{subject.title}</h1>
        {subject.description && <p className="muted">{subject.description}</p>}
      </section>

      {topics.size === 0 && <p className="empty">No notes in this subject yet.</p>}

      {[...topics].map(([topic, notes]) => (
        <section key={topic} className="topic">
          {topic && <h2>{topic.split("/").map(humanize).join(" › ")}</h2>}
          <ul className="note-list">
            {notes.map((note) => (
              <li key={note.href}>
                <Link href={note.href} className="note-link">
                  <span className={`kind-badge kind-${note.kind}`}>
                    {note.kind === "doc" ? "Doc" : "Notebook"}
                  </span>
                  <span className="note-title">{note.title}</span>
                </Link>
                {note.description && <p className="note-description">{note.description}</p>}
                <NoteMeta note={note} />
              </li>
            ))}
          </ul>
        </section>
      ))}
    </>
  );
}
