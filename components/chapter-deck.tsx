import { cacheLife } from "next/cache";
import Link from "next/link";
import { chapterReferences, NoteBody } from "@/components/note-parts";
import {
  type Chapter,
  editHrefs,
  CHAPTER_INTRO,
  subjectRepoPath,
  getNote,
  getSubject,
  listChapters,
  readChapterIntro,
  readChapterReferences,
  sectionAnchor,
  slideCrumbs,
  sectionNumber,
  chapterHref,
  DECK_COVER,
  DECK_OVERVIEW,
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
      <div className="prose">{await renderMarkdown(intro.body, intro.format, chapterReferences(subject, [chapter]))}</div>
    </div>
  );
}

/**
 * The chapter's References (`_references.mdx`): one list for all its sections,
 * numbered in its order, on a slide of its own before the closing one.
 */
async function ChapterReferences({ subject, chapter, crumbs }: { subject: string; chapter: string; crumbs: string }) {
  "use cache";
  cacheLife("max");
  const list = readChapterReferences(subject, chapter);
  if (!list) return null;
  return (
    <div id="deck-references" className="with-margin deck-part deck-references" data-slide-crumbs={crumbs} data-edit-path={editingEnabled() ? list.repoPath : undefined}>
      <div className="prose">{await renderMarkdown(list.body, list.format)}</div>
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
/**
 * A cover's ✎ Edit slide (lib/slides.ts reads `data-edit-targets`): its
 * settings file, `_subject.yml` or `_chapter.yml`, started from the title the
 * cover shows if it doesn't exist yet.
 */
function coverEdit(file: string, title: string): string {
  return JSON.stringify([{ edit: `/edit?path=${encodeURIComponent(file)}&create=1&title=${encodeURIComponent(title)}` }]);
}

/**
 * The cover of the notes as a whole (a subject): its title and description,
 * the author and the newest date. The first slide of the
 * subject's page, like the title page of a bound set of lecture notes.
 */
function NotesCover({ subject }: { subject: string }) {
  const info = getSubject(subject)!;
  const chapters = listChapters(subject);
  const sections = chapters.flatMap((c) => c.sections);
  const documents = sections.filter((section) => section.doc);
  const updated = documents
    .map((section) => section.doc?.date)
    .filter((date): date is string => Boolean(date))
    .sort()
    .at(-1);
  return (
    <div
      className="with-margin deck-part"
      data-slide-crumbs={info.title}
      data-edit-targets={editingEnabled() ? coverEdit(`${subjectRepoPath(subject)}/_subject.yml`, info.title) : undefined}
    >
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
      </header>
    </div>
  );
}

/**
 * A subject's page: the notes' cover, then the deck of the chapter that is
 * open in the menu (the first). Other chapters are their own pages, and every
 * chapter's deck opens with the notes' cover too.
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
  const named = listChapters(subject).filter((c) => c.slug);
  const number = named.findIndex((c) => c.slug === chapter.slug) + 1;
  // The chapter after this one, named on the closing slide.
  const next = number > 0 ? named[number] : undefined;
  const canEdit = editingEnabled();
  const intro = chapter.slug ? readChapterIntro(subject, chapter.slug) : undefined;
  const documents = chapter.sections.filter((section) => section.doc);
  // The newest date among the chapter's documents, for the cover.
  const updated = documents
    .map((section) => section.doc?.date)
    .filter((date): date is string => Boolean(date))
    .sort()
    .at(-1);

  return (
    <div className="deck" data-slides data-slide-crumbs={slideCrumbs(subject, chapter)}>
      {notesCover && <NotesCover subject={subject} />}
      {/* The cover: the deck's first slide, like the front of a printed lecture handout. */}
      <div
        className="with-margin deck-part"
        data-edit-targets={
          canEdit && chapter.slug
            ? coverEdit(`${subjectRepoPath(subject)}/${chapter.slug}/_chapter.yml`, chapter.title ?? "")
            : undefined
        }
      >
        <header id={DECK_COVER} className="note-header deck-cover">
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
          </header>
      </div>
      {/* Then an overview: the chapter's title, followed by the introduction (no lists of
          sections or notebooks: the menu and each section's header link to them).
          Its header line says so ("… · Overview"), so it needs no label of its own. */}
      <div className="with-margin deck-part" data-slide-crumbs={slideCrumbs(subject, chapter, "Overview")}>
        <header id={DECK_OVERVIEW} className="note-header deck-title">
          <aside className="marginnote marginalia">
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
          <h1>Chapter Overview</h1>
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
            data-slide-crumbs={slideCrumbs(subject, chapter, { href: section.href, title: note.title })}
            data-edit-targets={canEdit ? JSON.stringify(editHrefs(note)) : undefined}
          >
            {/* Each section opens with a divider slide, set like the chapter's
                cover: its number and title, and its abstract when it has one. */}
            <header className="note-header deck-cover deck-section">
              <p className="deck-cover-chapter">Section {sectionNumber(subject, chapter, section.href)}</p>
              <h1>{note.title}</h1>
              {note.description && <p className="deck-cover-lede">{note.description}</p>}
            </header>
            <NoteBody subject={subject} slug={section.slug} />
          </article>
        );
      })}
      {chapter.slug && <ChapterReferences subject={subject} chapter={chapter.slug} crumbs={slideCrumbs(subject, chapter, "References")} />}
      {/* The closing slide: set like the notes' cover (centred, opposite theme, flow field). */}
      <div className="with-margin deck-part" data-slide-crumbs={slideCrumbs(subject, chapter)}>
        <header className="note-header deck-cover notes-cover deck-end">
          <p className="deck-cover-subject">{number > 0 ? `End of chapter ${number}` : "End"}</p>
          <h1>Thank you</h1>
          {next?.slug && (
            <p className="deck-cover-meta">
              Next: <Link href={`${chapterHref(subject, next.slug)}#${DECK_COVER}`}>Chapter {number + 1} · {next.title}</Link>
            </p>
          )}
        </header>
      </div>
    </div>
  );
}
