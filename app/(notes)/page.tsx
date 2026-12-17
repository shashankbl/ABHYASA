import Link from "next/link";
import { PageFrame } from "@/components/page-frame";
import { listSubjects } from "@/lib/content";
import { subjectModified } from "@/lib/modified";

/** A folder, drawn large: a tab, a body, and the line where the flap folds. */
function FolderIcon() {
  return (
    <svg className="dir-icon" viewBox="0 0 64 52" aria-hidden focusable="false">
      <path
        className="dir-icon-body"
        d="M4 9a4 4 0 0 1 4-4h15l6 6h27a4 4 0 0 1 4 4v29a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4Z"
      />
      <path className="dir-icon-flap" d="M4 19h56" />
    </svg>
  );
}

export default function Home() {
  const folders = listSubjects().map((subject) => ({ ...subject, modified: subjectModified(subject.slug) }));

  // No contents menu here: the folders are the contents.
  return (
    <PageFrame crumbs={[{ label: "Notes" }]}>
      <section>
        <h1 className="page-title">Study notes</h1>
        <p className="page-lede">
          <em>Abhyāsa</em>, steady practice: interactive documents and Jupyter notebooks, gathered by subject.
        </p>

        <h2 className="section-heading">Notes</h2>
        {folders.length === 0 ? (
          <p className="empty">
            No notes yet. Add a folder under <code>content/</code>, such as <code>content/physics/</code>,
            and put a <code>.mdx</code> or <code>.ipynb</code> in it.
          </p>
        ) : (
          <ul className="dir-grid">
            {folders.map((folder) => (
              <li key={folder.slug}>
                <Link href={folder.href} className="dir-tile">
                  <FolderIcon />
                  <span className="dir-tile-name">{folder.title}</span>
                  <span className="dir-tile-date">
                    {folder.modified ? (
                      <>
                        <span className="sr-only">Modified </span>
                        <time dateTime={folder.modified}>{folder.modified}</time>
                      </>
                    ) : (
                      "—"
                    )}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </PageFrame>
  );
}
