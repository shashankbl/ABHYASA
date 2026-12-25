import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PageFrame } from "@/components/page-frame";
import { PresentButtons } from "@/components/present-buttons";
import { SectionLinks } from "@/components/section-links";
import { SideMenu } from "@/components/side-menu";
import { cacheLife } from "next/cache";
import { DirGrid } from "@/components/folder-grid";
import { CHAPTER_INTRO, getGroup, getSubject, listChapters, listGroups, listSubjects, readChapterIntro, subjectRepoPath } from "@/lib/content";
import { subjectModified } from "@/lib/modified";
import { editingEnabled } from "@/lib/editor";
import { renderMarkdown } from "@/lib/mdx";

export async function generateStaticParams() {
  return [...listSubjects(), ...listGroups()].map(({ slug }) => ({ subject: slug }));
}

export async function generateMetadata({ params }: PageProps<"/[subject]">): Promise<Metadata> {
  const { subject: slug } = await params;
  const found = getSubject(slug) ?? getGroup(slug);
  return found ? { title: found.title, description: found.description } : {};
}

/**
 * A chapter's introduction (`_intro.mdx` in its folder): text that belongs to
 * the chapter, not to any section. Rendered once at build time, like notes.
 */
async function ChapterIntroText({ subject, chapter }: { subject: string; chapter: string }) {
  "use cache";
  cacheLife("max");
  const intro = readChapterIntro(subject, chapter);
  if (!intro) return null;
  return (
    <div className="chapter-intro with-margin" data-edit-path={editingEnabled() ? intro.repoPath : undefined}>
      <div className="prose">{await renderMarkdown(intro.body, intro.format)}</div>
    </div>
  );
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

  const chapters = listChapters(subject.slug);
  const canEdit = editingEnabled();
  let chapterNumber = 0;

  return (
    <PageFrame
      crumbs={[
        { label: "Notes", href: "/" },
        ...(subject.group ? [{ label: subject.group.title, href: subject.group.href }] : []),
        { label: subject.title },
      ]}
      menu={<SideMenu subject={subject.slug} />}
    >
      {/* No right-hand margin here: the table of contents takes the full width. */}
      <section className="subject-contents" data-slides>
        <h1 className="page-title">{subject.title}</h1>
        {subject.description && <p className="page-lede">{subject.description}</p>}
        {chapters.length > 0 && (
          <p className="present-row">
            <PresentButtons />
          </p>
        )}

        {chapters.length === 0 && <p className="empty">No notes in this subject yet.</p>}

        {chapters.map((chapter) => {
          const number = chapter.slug ? ++chapterNumber : undefined;
          return (
            <section key={chapter.anchor} id={chapter.anchor} className="chapter">
              {chapter.title && (
                <h2 className="chapter-heading">
                  <span className="chapter-number">Chapter {number}</span>
                  {chapter.title}
                </h2>
              )}
              {/* Right under the heading, where it's easy to find, before the text it edits. */}
              {canEdit && chapter.slug && (
                <p className="editor-links edit-only">
                  {readChapterIntro(subject.slug, chapter.slug) ? (
                    <Link href={`/edit?path=${encodeURIComponent(readChapterIntro(subject.slug, chapter.slug)!.repoPath)}`}>
                      ✎ Edit introduction
                    </Link>
                  ) : (
                    <Link href={`/edit?path=${encodeURIComponent(`${subjectRepoPath(subject.slug)}/${chapter.slug}/${CHAPTER_INTRO}.mdx`)}&create=1`}>
                      + Add introduction
                    </Link>
                  )}
                </p>
              )}
              {chapter.slug && <ChapterIntroText subject={subject.slug} chapter={chapter.slug} />}
              {chapter.sections.length === 0 && <p className="empty">No sections yet.</p>}
              <ol className="sections">
                {chapter.sections.map((section, i) => (
                  <li key={section.href} className="section-row">
                    <span className="section-number">{number ? `${number}.${i + 1}` : i + 1}</span>
                    <div className="section-main">
                      <Link href={section.href} className="section-title">
                        {section.title}
                      </Link>
                      {section.description && <p className="section-description">{section.description}</p>}
                    </div>
                    <SectionLinks section={section} editable={canEdit} />
                  </li>
                ))}
              </ol>
            </section>
          );
        })}
      </section>
    </PageFrame>
  );
}
