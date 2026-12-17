import { FolderGrid } from "@/components/folder-grid";
import { PageFrame } from "@/components/page-frame";
import { listCategories, listShelf } from "@/lib/content";
import { groupModified, subjectModified } from "@/lib/modified";

export default function Home() {
  // Collections and the subjects outside them; a collection's subjects are on its own page.
  const folders = listShelf().map((item) =>
    item.kind === "group"
      ? { slug: item.group.slug, href: item.group.href, title: item.group.title, modified: groupModified(item.group.slug), subjects: item.group.subjects.length }
      : { slug: item.subject.slug, href: item.subject.href, title: item.subject.title, modified: subjectModified(item.subject.slug) },
  );

  // No contents menu here: the folders are the contents.
  return (
    <PageFrame crumbs={[{ label: "Notes" }]}>
      <section>
        {folders.length === 0 ? (
          <>
            <h2 className="section-heading">Notes</h2>
            <p className="empty">
              No notes yet. Add a folder under <code>content/</code>, such as <code>content/physics/</code>,
              and put a <code>.mdx</code> or <code>.ipynb</code> in it.
            </p>
          </>
        ) : (
          <FolderGrid folders={folders} categories={listCategories()} />
        )}
      </section>
    </PageFrame>
  );
}
