import Link from "next/link";
import { PageFrame } from "@/components/page-frame";
import { SideMenu } from "@/components/side-menu";
import { listSubjects } from "@/lib/content";
import { subjectModified } from "@/lib/modified";

function FolderIcon() {
  return (
    <svg className="dir-icon" viewBox="0 0 24 20" aria-hidden focusable="false">
      <path d="M1.5 3.5a1.5 1.5 0 0 1 1.5-1.5h5.4l2.2 2.4H21a1.5 1.5 0 0 1 1.5 1.5v10.6A1.5 1.5 0 0 1 21 18H3a1.5 1.5 0 0 1-1.5-1.5Z" />
      <path d="M1.5 7.5h21" />
    </svg>
  );
}

export default function Home() {
  const folders = listSubjects().map((subject) => ({ ...subject, modified: subjectModified(subject.slug) }));

  return (
    <PageFrame crumbs={[{ label: "Notes" }]} menu={<SideMenu />}>
      {/* No margin notes here, so no margin column: menu and listing, two columns. */}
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
          <table className="dir-list">
            <thead>
              <tr>
                <th scope="col">Name</th>
                <th scope="col">Modified</th>
              </tr>
            </thead>
            <tbody>
              {folders.map((folder) => (
                <tr key={folder.slug}>
                  <td>
                    <Link href={folder.href} className="dir-name">
                      <FolderIcon />
                      {folder.title}
                    </Link>
                  </td>
                  <td className="dir-modified">
                    {folder.modified ? <time dateTime={folder.modified}>{folder.modified}</time> : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </PageFrame>
  );
}
