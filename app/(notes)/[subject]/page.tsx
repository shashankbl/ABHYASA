import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PageFrame } from "@/components/page-frame";
import { SectionLinks } from "@/components/section-links";
import { SideMenu } from "@/components/side-menu";
import { cacheLife } from "next/cache";
import { CHAPTER_INTRO, getSubject, listChapters, listSubjects, readChapterIntro } from "@/lib/content";
import { editingEnabled } from "@/lib/editor";
import { renderMarkdown } from "@/lib/mdx";

export async function generateStaticParams() {
  return listSubjects().map(({ slug }) => ({ subject: slug }));
}

export async function generateMetadata({ params }: PageProps<"/[subject]">): Promise<Metadata> {
  const subject = getSubject((await params).subject);
  return subject ? { title: subject.title, description: subject.description } : {};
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
    <div className="chapter-intro with-margin">
      <div className="prose">{await renderMarkdown(intro.body, intro.format)}</div>
    </div>
  );
}

/** A subject as a book: numbered chapters, each an ordered list of sections. */
export default async function SubjectPage({ params }: PageProps<"/[subject]">) {
  const subject = getSubject((await params).subject);
  if (!subject) notFound();

  const chapters = listChapters(subject.slug);
  const canEdit = editingEnabled();
  const newIn = (dir: string, extra = "") => `/edit?new=${encodeURIComponent(dir)}${extra}`;
  let chapterNumber = 0;

  return (
    <PageFrame
      crumbs={[{ label: "Notes", href: "/" }, { label: subject.title }]}
      menu={<SideMenu subject={subject.slug} />}
    >
      {/* No right-hand margin here: the table of contents takes the full width. */}
      <section className="subject-contents">
        <h1 className="page-title">{subject.title}</h1>
        {subject.description && <p className="page-lede">{subject.description}</p>}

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
              {chapter.slug && <ChapterIntroText subject={subject.slug} chapter={chapter.slug} />}
              {canEdit && chapter.slug && (
                <p className="editor-links edit-only">
                  {readChapterIntro(subject.slug, chapter.slug) ? (
                    <Link href={`/edit?path=${encodeURIComponent(`content/${subject.slug}/${readChapterIntro(subject.slug, chapter.slug)!.file}`)}`}>
                      Edit introduction
                    </Link>
                  ) : (
                    <Link href={`/edit?path=${encodeURIComponent(`content/${subject.slug}/${chapter.slug}/${CHAPTER_INTRO}.mdx`)}&create=1`}>
                      + Add introduction
                    </Link>
                  )}
                </p>
              )}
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
              {canEdit && (
                <p className="editor-links edit-only">
                  <Link href={newIn(`content/${subject.slug}${chapter.slug ? `/${chapter.slug}` : ""}`)}>+ New section</Link>
                </p>
              )}
            </section>
          );
        })}
        {canEdit && (
          <p className="editor-links edit-only">
            <Link href={newIn(`content/${subject.slug}`, "&chapter=1")}>+ New chapter</Link>
          </p>
        )}
      </section>
    </PageFrame>
  );
}
