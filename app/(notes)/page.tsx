import Link from "next/link";
import { PageFrame } from "@/components/page-frame";
import { SideMenu } from "@/components/side-menu";
import { listNotes, listSubjects, topicAnchor, type NoteSummary } from "@/lib/content";

function plural(count: number, noun: string): string {
  return `${count} ${noun}${count === 1 ? "" : "s"}`;
}

/** A subject's first-level topic folders, each with how many notes it holds (nested ones included). */
function topicFolders(subjectHref: string, notes: NoteSummary[]) {
  const folders = new Map<string, { name: string; href: string; count: number }>();
  for (const note of notes) {
    const name = note.topic[0];
    if (!name) continue;
    const folder = folders.get(name);
    if (folder) folder.count += 1;
    // Notes are sorted by topic path, so the first one seen is the folder's first section.
    else folders.set(name, { name, href: `${subjectHref}#${topicAnchor(note.topic)}`, count: 1 });
  }
  return [...folders.values()];
}

function FolderIcon() {
  return (
    <svg className="folder-icon" viewBox="0 0 24 20" aria-hidden focusable="false">
      <path d="M1.5 3.5a1.5 1.5 0 0 1 1.5-1.5h5.4l2.2 2.4H21a1.5 1.5 0 0 1 1.5 1.5v10.6A1.5 1.5 0 0 1 21 18H3a1.5 1.5 0 0 1-1.5-1.5Z" />
      <path d="M1.5 7.5h21" />
    </svg>
  );
}

export default function Home() {
  const subjects = listSubjects().map((subject) => {
    const notes = listNotes(subject.slug);
    const docs = notes.filter((n) => n.kind === "doc").length;
    return {
      ...subject,
      docs,
      notebooks: notes.length - docs,
      loose: notes.filter((n) => n.topic.length === 0).length,
      folders: topicFolders(subject.href, notes),
    };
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
          <ul className="folders">
            {subjects.map((subject) => (
              <li key={subject.slug} className="folder">
                <FolderIcon />
                {/* The title's link covers the whole card; the topic links sit above it. */}
                <Link href={subject.href} className="folder-title">
                  {subject.title}
                </Link>
                <p className="folder-path">{subject.slug}/</p>
                {subject.description && <p className="folder-description">{subject.description}</p>}
                {(subject.folders.length > 0 || subject.loose > 0) && (
                  <ul className="folder-contents" aria-label={`Inside ${subject.title}`}>
                    {subject.folders.map((folder) => (
                      <li key={folder.name}>
                        <Link href={folder.href}>
                          <span className="folder-entry">{folder.name}/</span>
                          <span className="folder-count">
                            {folder.count}
                            <span className="sr-only"> {folder.count === 1 ? "note" : "notes"}</span>
                          </span>
                        </Link>
                      </li>
                    ))}
                    {subject.loose > 0 && (
                      <li>
                        <span className="folder-entry loose">
                          {subject.loose} {subject.loose === 1 ? "note" : "notes"} outside folders
                        </span>
                      </li>
                    )}
                  </ul>
                )}
                <p className="folder-totals">
                  {[
                    subject.docs > 0 && plural(subject.docs, "document"),
                    subject.notebooks > 0 && plural(subject.notebooks, "notebook"),
                  ]
                    .filter(Boolean)
                    .join(" · ") || "Empty"}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </PageFrame>
  );
}
