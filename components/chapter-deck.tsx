import { cacheLife } from "next/cache";
import Link from "next/link";
import { Marginalia, NoteBody } from "@/components/note-parts";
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
import { DEFAULT_AUTHOR } from "@/lib/site";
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
 * A chapter as one slide deck and its notebooks: a cover slide, an overview
 * (listing the sections and the notebooks that go with them), the chapter's introduction,
 * then each section's document in order (its title and abstract, then its
 * text). Notebooks stay pages of their own, linked from the title slide. Like binding
 * a chapter's handouts into one booklet: every section keeps its own numbering
 * (figures, equations, sidenotes), and lib/slides.ts cuts the whole into slides.
 */
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

/**
 * The cover of the notes as a whole (a subject): its title and description,
 * the author, the newest date, and what it holds. The first slide of the
 * subject's page, like the title page of a bound set of lecture notes.
 */
function NotesCover({ subject }: { subject: string }) {
  const info = getSubject(subject)!;
  const chapters = listChapters(subject);
  const sections = chapters.flatMap((c) => c.sections);
  const documents = sections.filter((section) => section.doc);
  const notebooks = sections.flatMap((section) => section.notebooks);
  const updated = documents
    .map((section) => section.doc?.date)
    .filter((date): date is string => Boolean(date))
    .sort()
    .at(-1);
  const counts = [
    plural(chapters.filter((c) => c.slug).length, "chapter"),
    plural(documents.length, "section"),
    ...(notebooks.length > 0 ? [plural(notebooks.length, "notebook")] : []),
  ].join(" · ");
  return (
    <div className="with-margin deck-part" data-slide-crumbs={info.title}>
      <header className="note-header deck-cover notes-cover">
        <p className="deck-cover-subject">Notes</p>
        <h1>{info.title}</h1>
        {info.description && <p className="deck-cover-lede">{info.description}</p>}
        <p className="deck-cover-meta">
          <span className="author">{DEFAULT_AUTHOR}</span>
          {updated && (
            <>
              {" · "}
              <time dateTime={updated}>{updated}</time>
            </>
          )}
        </p>
        <p className="deck-cover-counts">{counts}</p>
      </header>
    </div>
  );
}

/**
 * A subject's page: the notes' cover, then the deck of the chapter that is
 * open in the menu (the first). Other chapters are their own pages.
 */
export function SubjectDeck({ subject }: { subject: string }) {
  const first = listChapters(subject).find((c) => c.slug) ?? listChapters(subject)[0];
  if (first) return <ChapterDeck subject={subject} chapter={first} notesCover />;
  return (
    <div className="deck" data-slides>
      <NotesCover subject={subject} />
      <div className="with-margin deck-part">
        <p className="empty">No notes in this subject yet.</p>
      </div>
    </div>
  );
}

export function ChapterDeck({ subject, chapter, notesCover = false }: { subject: string; chapter: Chapter; notesCover?: boolean }) {
  const info = getSubject(subject)!;
  const number = listChapters(subject).filter((c) => c.slug).findIndex((c) => c.slug === chapter.slug) + 1;
  const canEdit = editingEnabled();
  const intro = chapter.slug ? readChapterIntro(subject, chapter.slug) : undefined;
  const documents = chapter.sections.filter((section) => section.doc);
  const notebooks = chapter.sections.flatMap((section) => section.notebooks);
  const counts = [
    `${documents.length} ${documents.length === 1 ? "section" : "sections"}`,
    ...(notebooks.length > 0 ? [`${notebooks.length} ${notebooks.length === 1 ? "notebook" : "notebooks"}`] : []),
  ].join(" · ");
  // The newest date among the chapter's documents, for the cover.
  const updated = documents
    .map((section) => section.doc?.date)
    .filter((date): date is string => Boolean(date))
    .sort()
    .at(-1);

  return (
    <div className="deck" data-slides data-slide-crumbs={`${info.title} · ${chapter.title ?? ""}`}>
      {notesCover && <NotesCover subject={subject} />}
      {/* The cover: the deck's first slide, like the front of a printed lecture handout. */}
      <div className="with-margin deck-part">
        <header className="note-header deck-cover">
          <p className="deck-cover-subject">{info.title}</p>
          <p className="deck-cover-chapter">Chapter {number}</p>
          <h1>{chapter.title}</h1>
          <p className="deck-cover-meta">
            <span className="author">{DEFAULT_AUTHOR}</span>
            {updated && (
              <>
                {" · "}
                <time dateTime={updated}>{updated}</time>
              </>
            )}
          </p>
          <p className="deck-cover-counts">{counts}</p>
        </header>
      </div>
      {/* Then an overview: the sections and notebooks, followed by the introduction.
          Its header line says so ("… · Overview"), so it needs no label of its own. */}
      <div className="with-margin deck-part" data-slide-crumbs={`${info.title} · ${chapter.title ?? ""} · Overview`}>
        <header className="note-header deck-title">
          <aside className="marginnote marginalia">
            <p>{counts}</p>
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
            data-slide-crumbs={`${info.title} · ${chapter.title ?? ""} · ${note.title}`}
            data-edit-targets={canEdit ? JSON.stringify(editHrefs(note)) : undefined}
          >
            <header className="note-header">
              <Marginalia note={note} section={section} />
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
