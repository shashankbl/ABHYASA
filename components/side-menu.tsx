import type { ReactNode } from "react";
import Link from "next/link";
import { getSubject, listChapters } from "@/lib/content";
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
 * The left column: only the open subject's chapters and their sections,
 * numbered as on the subject page. On a note's page its section is marked,
 * with that note's headings under it.
 */
export function SideMenu({
  subject,
  currentHref,
  headings = [],
}: {
  subject: string;
  currentHref?: string;
  headings?: Heading[];
}) {
  const info = getSubject(subject);
  const chapters = listChapters(subject);
  const numbers = sectionNumbers(headings);
  let chapterNumber = 0;

  return (
    <MenuShell>
      {info && (
        <p className="menu-subject-title">
          <Link href={info.href} aria-current={currentHref ? undefined : "page"}>
            {info.title}
          </Link>
        </p>
      )}
      {chapters.length === 0 && <p className="menu-empty">No chapters yet.</p>}
      {chapters.map((chapter) => {
        const number = chapter.slug ? ++chapterNumber : undefined;
        return (
          <div key={chapter.anchor}>
            {chapter.title && (
              <p className="menu-topic">
                <a href={`${info?.href ?? ""}#${chapter.anchor}`}>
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
                      <ul className="menu-toc" aria-label="On this page">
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
      })}
    </MenuShell>
  );
}
