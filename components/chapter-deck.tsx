import { cacheLife } from "next/cache";
import Link from "next/link";
import { Marginalia, NoteBody } from "@/components/note-parts";
import { PresentButtons } from "@/components/present-buttons";
import {
  type Chapter,
  editHrefs,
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
 * A chapter as one slide deck and its notebooks: a title slide (listing the
 * sections and the notebooks that go with them), the chapter's introduction,
 * then each section's document in order (its title and abstract, then its
 * text). Notebooks stay pages of their own, linked from the title slide. Like binding
 * a chapter's handouts into one booklet: every section keeps its own numbering
 * (figures, equations, sidenotes), and lib/slides.ts cuts the whole into slides.
 */
export function ChapterDeck({ subject, chapter }: { subject: string; chapter: Chapter }) {
  const info = getSubject(subject)!;
  const number = listChapters(subject).filter((c) => c.slug).findIndex((c) => c.slug === chapter.slug) + 1;
  const canEdit = editingEnabled();
  const intro = chapter.slug ? readChapterIntro(subject, chapter.slug) : undefined;
  const documents = chapter.sections.filter((section) => section.doc);
  const notebooks = chapter.sections.flatMap((section) => section.notebooks);

  return (
    <div className="deck" data-slides>
      <div className="with-margin deck-part">
        <header className="note-header deck-title">
          <aside className="marginnote marginalia">
            <p>
              <PresentButtons />
            </p>
            <p>
              {documents.length} {documents.length === 1 ? "section" : "sections"}
              {notebooks.length > 0 && `, ${notebooks.length} ${notebooks.length === 1 ? "notebook" : "notebooks"}`}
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
          {documents.length > 0 && (
            <ol className="deck-sections">
              {documents.map((section) => (
                <li key={section.href}>
                  <a href={`#${sectionAnchor(section)}`}>{section.title}</a>
                </li>
              ))}
            </ol>
          )}
          {notebooks.length > 0 && (
            <div className="deck-notebooks">
              <p className="deck-kind">Notebooks</p>
              <ul>
                {notebooks.map((notebook) => (
                  <li key={notebook.href}>
                    <Link href={notebook.href}>{notebook.title}</Link>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </header>
      </div>
      {chapter.slug && <ChapterIntroText subject={subject} chapter={chapter.slug} />}
      {documents.length === 0 && (
        <div className="with-margin deck-part">
          <p className="empty">No sections yet.</p>
        </div>
      )}
      {documents.map((section) => {
        const note = getNote(subject, section.slug);
        if (!note || note.kind !== "doc") return null;
        return (
          <article
            key={section.href}
            id={sectionAnchor(section)}
            className="with-margin note deck-part"
            data-edit-targets={canEdit ? JSON.stringify(editHrefs(note)) : undefined}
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
