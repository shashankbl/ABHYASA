import Link from "next/link";
import { PageFrame } from "@/components/page-frame";
import { roman, SideMenu } from "@/components/side-menu";
import { listNotes, listSubjects } from "@/lib/content";

function plural(count: number, noun: string): string {
  return `${count} ${noun}${count === 1 ? "" : "s"}`;
}

export default function Home() {
  const subjects = listSubjects().map((subject) => {
    const notes = listNotes(subject.slug);
    const docs = notes.filter((n) => n.kind === "doc").length;
    return { ...subject, docs, notebooks: notes.length - docs };
  });

  return (
    <PageFrame crumbs={[{ label: "Subjects" }]} menu={<SideMenu />}>
      <section className="with-margin">
        <aside className="marginnote">
          <span lang="sa">स तु दीर्घकालनैरन्तर्यसत्कारासेवितो दृढभूमिः</span>
          <br />
          <em>
            Practice becomes firmly grounded when it is kept up for a long time, without a break, and with
            care.
          </em>{" "}
          Yoga Sūtra 1.14
        </aside>
        <h1 className="page-title">Study notes</h1>
        <p className="page-lede">
          <em>Abhyāsa</em>, steady practice: interactive documents and Jupyter notebooks, gathered by subject.
        </p>

        <h2 className="section-heading">Subjects</h2>
        {subjects.length === 0 ? (
          <p className="empty">
            No subjects yet. Add a folder under <code>content/</code>, such as <code>content/physics/</code>,
            and put a <code>.mdx</code> or <code>.ipynb</code> in it.
          </p>
        ) : (
          <ol className="contents">
            {subjects.map((subject, i) => (
              <li key={subject.slug}>
                <Link href={subject.href} className="contents-line">
                  <span className="numeral">{roman(i + 1)}.</span>
                  <span className="title">{subject.title}</span>
                  <span className="leader" aria-hidden />
                  <span className="detail">
                    {plural(subject.docs, "document")}, {plural(subject.notebooks, "notebook")}
                  </span>
                </Link>
                {subject.description && <p className="contents-description">{subject.description}</p>}
              </li>
            ))}
          </ol>
        )}
      </section>
    </PageFrame>
  );
}
