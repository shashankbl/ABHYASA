import Link from "next/link";
import { humanize, listNotes, listSubjects, type NoteSummary } from "@/lib/content";
import type { Heading } from "@/lib/toc";

export function roman(n: number): string {
  const numerals: [number, string][] = [
    [1000, "m"], [900, "cm"], [500, "d"], [400, "cd"], [100, "c"], [90, "xc"],
    [50, "l"], [40, "xl"], [10, "x"], [9, "ix"], [5, "v"], [4, "iv"], [1, "i"],
  ];
  let out = "";
  for (const [value, letters] of numerals) {
    while (n >= value) {
      out += letters;
      n -= value;
    }
  }
  return out;
}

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
                  <span className="numeral">{roman(i + 1)}.</span>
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
                                  {headings.map((heading) => (
                                    <li key={heading.id} className={`depth-${heading.depth}`}>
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
