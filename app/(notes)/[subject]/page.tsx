import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageFrame } from "@/components/page-frame";
import { SideMenu } from "@/components/side-menu";
import { DirGrid } from "@/components/folder-grid";
import { SubjectDeck } from "@/components/chapter-deck";
import { getDeckHeadings } from "@/components/note-parts";
import { getGroup, getSubject, listChapters, listGroups, listSubjects } from "@/lib/content";
import { subjectModified } from "@/lib/modified";

export async function generateStaticParams() {
  return [...listSubjects(), ...listGroups()].map(({ slug }) => ({ subject: slug }));
}

export async function generateMetadata({ params }: PageProps<"/[subject]">): Promise<Metadata> {
  const { subject: slug } = await params;
  const found = getSubject(slug) ?? getGroup(slug);
  return found ? { title: found.title, description: found.description } : {};
}

/** A collection of subjects: its own folder grid, like the Notes page. */
function GroupPage({ slug }: { slug: string }) {
  const group = getGroup(slug)!;
  const folders = group.subjects.map((member) => {
    const subject = getSubject(member)!;
    return { slug: subject.slug, href: subject.href, title: subject.title, modified: subjectModified(subject.slug) };
  });
  return (
    <PageFrame crumbs={[{ label: "Notes", href: "/" }, { label: group.title }]}>
      <section className="group-page">
        <p className="group-kind">Collection</p>
        <h1 className="page-title">{group.title}</h1>
        {group.description && <p className="page-lede">{group.description}</p>}
        {folders.length === 0 ? <p className="empty">No subjects in this collection yet.</p> : <DirGrid folders={folders} />}
      </section>
    </PageFrame>
  );
}

/** A subject as a book: numbered chapters, each an ordered list of sections. A collection's address shows the collection. */
export default async function SubjectPage({ params }: PageProps<"/[subject]">) {
  const { subject: slug } = await params;
  if (getGroup(slug)) return <GroupPage slug={decodeURIComponent(slug)} />;
  const subject = getSubject(slug);
  if (!subject) notFound();
  const firstChapter = listChapters(subject.slug).find((c) => c.slug)?.slug;

  return (
    <PageFrame
      crumbs={[
        { label: "Notes", href: "/" },
        ...(subject.group ? [{ label: subject.group.title, href: subject.group.href }] : []),
        { label: subject.title },
      ]}
      menu={<SideMenu subject={subject.slug} currentChapter={firstChapter} deck={firstChapter ? await getDeckHeadings(subject.slug, firstChapter) : undefined} present />}
    >
      {/* The notes' cover, then the slides of the chapter open in the menu (the first). */}
      <SubjectDeck subject={subject.slug} />
    </PageFrame>
  );
}
