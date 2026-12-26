import type { ReactNode } from "react";
import Link from "next/link";
import {
  chapterHref,
  DECK_COVER,
  getSubject,
  listChapters,
  readChapterReferences,
  sectionDeckHref,
  subjectRepoPath,
} from "@/lib/content";
import { PresentButtons } from "@/components/present-buttons";
import { SectionTools } from "@/components/section-links";
import { editingEnabled } from "@/lib/editor";
import { sectionNumbers, type Heading } from "@/lib/toc";

/** The left column's shell: a "Contents" heading that folds away on narrow screens. */
function MenuShell({
  children,
  actions,
  present,
}: {
  children: ReactNode;
  actions?: ReactNode;
  present?: boolean;
}) {
  return (
    <nav className="menu" aria-label="Contents">
      {/* Present / Full screen for the page's slides (and starts them), above the contents. */}
      {present && <PresentButtons />}
      {actions}
      {/* On narrow screens the checkbox folds the menu away; no script needed. */}
      <input type="checkbox" id="menu-toggle" className="menu-toggle" />
      <label htmlFor="menu-toggle" className="menu-heading menu-toggle-label">
        Contents
      </label>
      <p className="menu-heading menu-heading-static">Contents</p>
      <div className="menu-body">{children}</div>
    </nav>
  );
}

/** Headings under a menu entry, numbered, each linking to `base#id`. */
function HeadingList({ headings, base = "" }: { headings: Heading[]; base?: string }) {
  const numbers = sectionNumbers(headings);
  return (
    <ul className="menu-toc" aria-label="On this page">
      {headings.map((heading, h) => (
        <li key={heading.id} className={`depth-${heading.depth}`}>
          <span className="section-number">{numbers[h]}</span>
          <a href={`${base}#${heading.id}`}>{heading.text}</a>
        </li>
      ))}
    </ul>
  );
}

/**
 * The left column: only the open subject's chapters (each a slide deck) and
 * their sections, numbered as on the subject page. Chapters link to their
 * decks and sections to their place in the deck. On a note's page its section
 * is marked, with that note's headings under it; on a deck (`deck`: its
 * headings), its chapter lists every section and their headings,
 * each linking to its own slide (lib/slides.ts brings the slide into view).
 */
export function SideMenu({
  subject,
  currentHref,
  currentChapter,
  headings = [],
  deck,
  present = false,
}: {
  subject: string;
  currentHref?: string;
  currentChapter?: string;
  headings?: Heading[];
  /** On a deck page: the open chapter's headings (introduction, and per section address). */
  deck?: { intro: Heading[]; sections: Record<string, Heading[]> };
  /** The page shows slides (a note or a chapter's deck): offer Present and Full screen. */
  present?: boolean;
}) {
  const info = getSubject(subject);
  const chapters = listChapters(subject);
  let chapterNumber = 0;

  // New sections go in the chapter being read, else the last chapter, else
  // directly in the subject; the editor lets you pick another.
  const named = chapters.filter((chapter) => chapter.slug);
  const here = chapters.find(
    (chapter) =>
      (currentChapter && chapter.slug === currentChapter) ||
      chapter.sections.some((section) => section.href === currentHref),
  );
  const target = (here?.slug ? here : named[named.length - 1])?.slug;
  const newIn = (dir: string, extra = "") =>
    `/edit?new=${encodeURIComponent(dir)}${extra}`;
  const actions = editingEnabled() ? (
    <div className="menu-actions edit-only">
      <Link
        className="menu-button"
        href={newIn(`${subjectRepoPath(subject)}${target ? `/${target}` : ""}`)}
        title="New section"
      >
        + Section
      </Link>
      <Link
        className="menu-button"
        href={newIn(subjectRepoPath(subject), "&chapter=1")}
        title="New chapter"
      >
        + Chapter
      </Link>
    </div>
  ) : undefined;

  return (
    <MenuShell actions={actions} present={present}>
      {info && (
        <p className="menu-subject-title">
          <Link
            href={info.href}
            aria-current={currentHref || currentChapter ? undefined : "page"}
          >
            {info.title}
          </Link>
        </p>
      )}
      {chapters.length === 0 && <p className="menu-empty">No chapters yet.</p>}
      {chapters.map((chapter, c) => {
        const number = chapter.slug ? ++chapterNumber : undefined;
        // The deck being shown: every entry links to its own slide.
        const inDeck = deck && chapter.slug && chapter.slug === currentChapter ? deck : undefined;
        const deckHref = chapter.slug ? chapterHref(subject, chapter.slug) : "";
        const sections = (
          <ol className="menu-notes">
            {chapter.sections.map((section, i) => {
              const current = section.href === currentHref;
              return (
                <li key={section.href}>
                  <div className="menu-section-row">
                    <Link
                      href={sectionDeckHref(subject, chapter, section)}
                      aria-current={current ? "page" : undefined}
                    >
                      <span className="section-number">
                        {number ? `${number}.${i + 1}` : i + 1}
                      </span>
                      {section.title}
                    </Link>
                    <SectionTools section={section} currentHref={currentHref} />
                  </div>
                  {current && headings.length > 0 && <HeadingList headings={headings} />}
                  {inDeck && (inDeck.sections[section.href]?.length ?? 0) > 0 && (
                    <HeadingList headings={inDeck.sections[section.href]} base={deckHref} />
                  )}
                </li>
              );
            })}
            {/* The chapter's References slide, after its sections. */}
            {chapter.slug && readChapterReferences(subject, chapter.slug) && (
              <li className="menu-references">
                <Link href={`${deckHref}#deck-references`}>
                  <span className="section-number" aria-hidden="true" />
                  References
                </Link>
              </li>
            )}
          </ol>
        );
        // Sections outside any chapter are always shown.
        if (!chapter.title) return <div key={chapter.anchor}>{sections}</div>;
        // One chapter open at a time: <details> sharing a name close each other
        // when one opens (like an accordion). The chapter being read starts
        // open; on the subject page, the first.
        const open = here
          ? chapter === here
          : c === chapters.findIndex((other) => other.title);
        return (
          <details
            key={chapter.anchor}
            name="menu-chapters"
            className="menu-chapter"
            open={open}
          >
            <summary className="menu-topic">
              {chapter.slug ? (
                <Link
                  href={`${chapterHref(subject, chapter.slug)}#${DECK_COVER}`}
                  aria-current={
                    chapter.slug === currentChapter ? "page" : undefined
                  }
                >
                  {number}. {chapter.title}
                </Link>
              ) : (
                <span>{chapter.title}</span>
              )}
            </summary>
            {sections}
          </details>
        );
      })}
    </MenuShell>
  );
}

/** A left menu that lists only one page's headings, numbered (the user guide). */
export function HeadingsMenu({
  title,
  headings,
}: {
  title: string;
  headings: Heading[];
}) {
  const numbers = sectionNumbers(headings);
  return (
    <MenuShell>
      <p className="menu-subject-title">{title}</p>
      <ul className="menu-toc menu-toc-plain" aria-label="On this page">
        {headings.map((heading, h) => (
          <li key={heading.id} className={`depth-${heading.depth}`}>
            <span className="section-number">{numbers[h]}</span>
            <a href={`#${heading.id}`}>{heading.text}</a>
          </li>
        ))}
      </ul>
    </MenuShell>
  );
}
