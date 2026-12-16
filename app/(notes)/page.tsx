import Link from "next/link";
import { listNotes, listSubjects } from "@/lib/content";

export default function Home() {
  const subjects = listSubjects().map((subject) => {
    const notes = listNotes(subject.slug);
    return {
      ...subject,
      docs: notes.filter((n) => n.kind === "doc").length,
      notebooks: notes.filter((n) => n.kind === "notebook").length,
    };
  });

  return (
    <>
      <section className="intro">
        <h1>Study notes</h1>
        <p className="muted">
          <em>Abhyāsa</em>, steady practice. Interactive documents and Jupyter notebooks, by subject.
        </p>
      </section>

      {subjects.length === 0 ? (
        <p className="empty">
          No subjects yet. Add a folder under <code>content/</code>, such as{" "}
          <code>content/machine-learning/</code>, and put a <code>.mdx</code> or <code>.ipynb</code> in it.
        </p>
      ) : (
        <ul className="subject-grid">
          {subjects.map((subject) => (
            <li key={subject.slug}>
              <Link href={subject.href} className="subject-card">
                <h2>{subject.title}</h2>
                {subject.description && <p>{subject.description}</p>}
                <p className="subject-counts">
                  {plural(subject.docs, "document")} · {plural(subject.notebooks, "notebook")}
                </p>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

function plural(count: number, noun: string): string {
  return `${count} ${noun}${count === 1 ? "" : "s"}`;
}
