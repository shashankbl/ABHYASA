import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PageFrame } from "@/components/page-frame";
import { SideMenu } from "@/components/side-menu";
import { getSubject, humanize, listNotes, listSubjects, topicAnchor, type NoteSummary } from "@/lib/content";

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

  const notes = listNotes(subject.slug);
  // Group notes by their topic folder; notes at the subject's top level come first.
  const topics = new Map<string, { id: string; label: string; notes: NoteSummary[] }>();
  for (const note of notes) {
    const key = note.topic.join("/");
    const group = topics.get(key) ?? { id: topicAnchor(note.topic), label: note.topic.map(humanize).join(" › "), notes: [] };
    group.notes.push(note);
    topics.set(key, group);
  }
  const docs = notes.filter((n) => n.kind === "doc").length;

  return (
    <PageFrame
      crumbs={[{ label: "Notes", href: "/" }, { label: subject.title }]}
      menu={<SideMenu currentSubject={subject.slug} />}
    >
      <section className="with-margin">
        {notes.length > 0 && (
          <aside className="marginnote">
            {docs} {docs === 1 ? "document" : "documents"} and {notes.length - docs}{" "}
            {notes.length - docs === 1 ? "notebook" : "notebooks"}
            {topics.size > 1 && `, in ${topics.size} topics`}.
          </aside>
        )}
        <h1 className="page-title">{subject.title}</h1>
        {subject.description && <p className="page-lede">{subject.description}</p>}

        {notes.length === 0 && <p className="empty">No notes in this subject yet.</p>}

        {[...topics.values()].map(({ id, label, notes: list }) => (
          <section key={id} id={label ? id : undefined}>
            {label && <h2 className="section-heading">{label}</h2>}
            <ul className="contents notes">
              {list.map((note) => (
                <li key={note.href}>
                  <Link href={note.href} className="contents-line">
                    <span className="title">{note.title}</span>
                    <span className="leader" aria-hidden />
                    <span className="detail">{note.kind === "doc" ? "document" : "notebook"}</span>
                  </Link>
                  {note.description && <p className="contents-description">{note.description}</p>}
                </li>
              ))}
            </ul>
          </section>
        ))}
      </section>
    </PageFrame>
  );
}
