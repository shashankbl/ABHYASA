import { cacheLife } from "next/cache";
import Link from "next/link";
import { Marginalia, NoteBody } from "@/components/note-parts";
import { PresentButtons } from "@/components/present-buttons";
import {
  type Chapter,
  CHAPTER_INTRO,
  subjectRepoPath,
  getNote,
  getSubject,
  listChapters,
  readChapterIntro,
  sectionAnchor,
} from "@/lib/content";
import { editingEnabled } from "@/lib/editor";
import { renderMarkdown } from "@/lib/mdx";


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

/**
 * A chapter as one slide deck: a title slide, the chapter's introduction, then
 * each section in order (its title and abstract, then its text). Like binding
 * a chapter's handouts into one booklet: every section keeps its own numbering
 * (figures, equations, sidenotes), and lib/slides.ts cuts the whole into slides.
 */
export function ChapterDeck({ subject, chapter }: { subject: string; chapter: Chapter }) {
  const info = getSubject(subject)!;
  const number = listChapters(subject).filter((c) => c.slug).findIndex((c) => c.slug === chapter.slug) + 1;
  const canEdit = editingEnabled();
  const intro = chapter.slug ? readChapterIntro(subject, chapter.slug) : undefined;

  return (
    <div className="deck" data-slides>
      <div className="with-margin deck-part">
        <header className="note-header deck-title">
          <aside className="marginnote marginalia">
            <p>
              <PresentButtons />
            </p>
            <p>
              {chapter.sections.length} {chapter.sections.length === 1 ? "section" : "sections"}
            </p>
            {canEdit && chapter.slug && (
              <p className="edit-only">
                <Link
                  className="download"
                  href={
                    intro
                      ? `/edit?path=${encodeURIComponent(intro.repoPath)}`
                      : `/edit?path=${encodeURIComponent(`${subjectRepoPath(subject)}/${chapter.slug}/${CHAPTER_INTRO}.mdx`)}&create=1`
                  }
                >
                  {intro ? "Edit introduction" : "Add introduction"}
                </Link>
              </p>
            )}
          </aside>
          <p className="deck-kind">
            {info.title} · Chapter {number}
          </p>
          <h1>{chapter.title}</h1>
          {chapter.sections.length > 0 && (
            <ol className="deck-sections">
              {chapter.sections.map((section) => (
                <li key={section.href}>
                  <a href={`#${sectionAnchor(section)}`}>{section.title}</a>
                </li>
              ))}
            </ol>
          )}
        </header>
      </div>
      {chapter.slug && <ChapterIntroText subject={subject} chapter={chapter.slug} />}
      {chapter.sections.length === 0 && (
        <div className="with-margin deck-part">
          <p className="empty">No sections yet.</p>
        </div>
      )}
      {chapter.sections.map((section) => {
        const note = getNote(subject, section.slug);
        if (!note) return null;
        return (
          <article
            key={section.href}
            id={sectionAnchor(section)}
            className="with-margin note deck-part"
            data-edit-path={note.kind === "doc" && canEdit ? note.repoPath : undefined}
          >
            <header className="note-header">
              <Marginalia note={note} section={section} present={false} />
              <h1>{note.title}</h1>
              <p className="byline">
                by <span className="author">{note.author}</span>
              </p>
              {note.description && (
                <p className="note-description">
                  <span className="abstract-label">Abstract.</span>
                  {note.description}
                </p>
              )}
            </header>
            <NoteBody subject={subject} slug={section.slug} />
          </article>
        );
      })}
    </div>
  );
}
