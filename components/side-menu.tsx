import Link from "next/link";
import { listChapters, listSubjects } from "@/lib/content";
import { sectionNumbers, type Heading } from "@/lib/toc";

/**
 * The left column: every subject, and inside the one being read its chapters
 * and their sections, numbered as on the subject page. Under the open
 * section, the headings of the page being read.
 */
export function SideMenu({
  currentSubject,
  currentHref,
  headings = [],
}: {
  currentSubject?: string;
  currentHref?: string;
  headings?: Heading[];
}) {
  const subjects = listSubjects();

  return (
    <nav className="menu" aria-label="Contents">
      {/* On narrow screens the checkbox folds the menu away; no script needed. */}
      <input type="checkbox" id="menu-toggle" className="menu-toggle" />
      <label htmlFor="menu-toggle" className="menu-heading menu-toggle-label">
        Contents
      </label>
      <p className="menu-heading menu-heading-static">Contents</p>

      <div className="menu-body">
        <ul>
          {subjects.map((subject, i) => {
            const open = subject.slug === currentSubject;
            return (
              <li key={subject.slug} className="menu-subject">
                <Link href={subject.href} aria-current={open && !currentHref ? "page" : undefined}>
                  <span className="numeral">{i + 1}</span>
                  <span>{subject.title}</span>
                </Link>
                {open && (
                  <ChapterList subject={subject.slug} subjectHref={subject.href} currentHref={currentHref} headings={headings} />
                )}
              </li>
            );
          })}
        </ul>
      </div>
    </nav>
  );
}

/** One subject's chapters and sections, with the current section's headings under it. */
function ChapterList({
  subject,
  subjectHref,
  currentHref,
  headings,
}: {
  subject: string;
  subjectHref: string;
  currentHref?: string;
  headings: Heading[];
}) {
  const numbers = sectionNumbers(headings);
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
          {chapter.sections.map((section, i) => {
            const current = section.href === currentHref;
            return (
              <li key={section.href}>
                <Link href={section.href} aria-current={current ? "page" : undefined}>
                  <span className="section-number">{number ? `${number}.${i + 1}` : i + 1}</span>
                  {section.title}
                </Link>
                {current && headings.length > 0 && (
                  <ul className="menu-headings" aria-label="On this page">
                    {headings.map((heading, h) => (
                      <li key={heading.id} className={`depth-${heading.depth}`}>
                        <span className="section-number">{numbers[h]}</span>
                        <a href={`#${heading.id}`}>{heading.text}</a>
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            );
          })}
        </ol>
      </div>
    );
  });
}
