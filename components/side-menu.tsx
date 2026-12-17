import type { ReactNode } from "react";
import Link from "next/link";
import { listChapters, listSubjects } from "@/lib/content";
import { sectionNumbers, type Heading } from "@/lib/toc";

/** The left column's shell: a "Contents" heading that folds away on narrow screens. */
function MenuShell({ children }: { children: ReactNode }) {
  return (
    <nav className="menu" aria-label="Contents">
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

/**
 * The left column of a subject page: every subject, and inside the open one
 * its chapters and their sections, numbered as on the subject page.
 */
export function SideMenu({ currentSubject }: { currentSubject?: string }) {
  const subjects = listSubjects();

  return (
    <MenuShell>
      <ul>
        {subjects.map((subject, i) => {
          const open = subject.slug === currentSubject;
          return (
            <li key={subject.slug} className="menu-subject">
              <Link href={subject.href} aria-current={open ? "page" : undefined}>
                <span className="numeral">{i + 1}</span>
                <span>{subject.title}</span>
              </Link>
              {open && <ChapterList subject={subject.slug} subjectHref={subject.href} />}
            </li>
          );
        })}
      </ul>
    </MenuShell>
  );
}

/**
 * The left column of a note: only that note's own table of contents, numbered
 * as its headings are. The address bar leads back to the chapter and subject.
 */
export function NoteContents({ headings }: { headings: Heading[] }) {
  const numbers = sectionNumbers(headings);

  return (
    <MenuShell>
      {headings.length > 0 ? (
        <ul className="menu-toc" aria-label="On this page">
          {headings.map((heading, h) => (
            <li key={heading.id} className={`depth-${heading.depth}`}>
              <span className="section-number">{numbers[h]}</span>
              <a href={`#${heading.id}`}>{heading.text}</a>
            </li>
          ))}
        </ul>
      ) : (
        <p className="menu-empty">This note has no headings.</p>
      )}
    </MenuShell>
  );
}

/** One subject's chapters and sections. */
function ChapterList({ subject, subjectHref }: { subject: string; subjectHref: string }) {
  let chapterNumber = 0;

  return listChapters(subject).map((chapter) => {
    const number = chapter.slug ? ++chapterNumber : undefined;
    return (
      <div key={chapter.anchor}>
        {chapter.title && (
          <p className="menu-topic">
            <a href={`${subjectHref}#${chapter.anchor}`}>
              {number}. {chapter.title}
            </a>
          </p>
        )}
        <ol className="menu-notes">
          {chapter.sections.map((section, i) => (
            <li key={section.href}>
              <Link href={section.href}>
                <span className="section-number">{number ? `${number}.${i + 1}` : i + 1}</span>
                {section.title}
              </Link>
            </li>
          ))}
        </ol>
      </div>
    );
  });
}
