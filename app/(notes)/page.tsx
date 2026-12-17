import { FolderGrid } from "@/components/folder-grid";
import { PageFrame } from "@/components/page-frame";
import { listStudyPath, listSubjects } from "@/lib/content";
import { subjectModified } from "@/lib/modified";

export default function Home() {
  const folders = listSubjects().map(({ slug, href, title }) => ({ slug, href, title, modified: subjectModified(slug) }));

  // No contents menu here: the folders are the contents.
  return (
    <PageFrame crumbs={[{ label: "Notes" }]}>
      <section>
        <p className="page-lede">
          <em>Abhyāsa</em>, steady practice: interactive documents and Jupyter notebooks, gathered by subject.
        </p>

        {folders.length === 0 ? (
          <>
            <h2 className="section-heading">Notes</h2>
            <p className="empty">
              No notes yet. Add a folder under <code>content/</code>, such as <code>content/physics/</code>,
              and put a <code>.mdx</code> or <code>.ipynb</code> in it.
            </p>
          </>
        ) : (
          <FolderGrid folders={folders} stages={listStudyPath()} />
        )}
      </section>
    </PageFrame>
  );
}
