import Link from "next/link";
import { humanize, listNotes, listSubjects, type NoteSummary } from "@/lib/content";
import { sectionNumbers, type Heading } from "@/lib/toc";

function groupByTopic(notes: NoteSummary[]): [string, NoteSummary[]][] {
  const topics = new Map<string, NoteSummary[]>();
  for (const note of notes) {
    const key = note.topic.map(humanize).join(" › ");
    topics.set(key, [...(topics.get(key) ?? []), note]);
  }
  return [...topics];
}

/**
 * The left column: every subject, and inside the one being read its topics and
 * notes. Under the open note, its section headings.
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
  const numbers = sectionNumbers(headings);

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
                {open &&
                  groupByTopic(listNotes(subject.slug)).map(([topic, notes]) => (
                    <div key={topic}>
                      {topic && <p className="menu-topic">{topic}</p>}
                      <ul className="menu-notes">
                        {notes.map((note) => {
                          const current = note.href === currentHref;
                          return (
                            <li key={note.href}>
                              <Link href={note.href} aria-current={current ? "page" : undefined}>
                                {note.title}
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
                      </ul>
                    </div>
                  ))}
              </li>
            );
          })}
        </ul>
      </div>
    </nav>
  );
}
