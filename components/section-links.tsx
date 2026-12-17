import Link from "next/link";
import type { NoteKind, Section } from "@/lib/content";

const LABELS: Record<NoteKind, string> = { doc: "Document", notebook: "Notebook" };

/**
 * "Document · Notebook" next to a section: a link for each one the section
 * has, a greyed label for each it doesn't, so the columns line up down a list.
 * `current` marks the one being read.
 */
export function SectionLinks({ section, current }: { section: Section; current?: NoteKind }) {
  return (
    <span className="section-links">
      {(["doc", "notebook"] as const).map((kind) => {
        const note = kind === "doc" ? section.doc : section.notebook;
        if (!note) {
          return (
            <span key={kind} className="section-link missing" title={`No ${LABELS[kind].toLowerCase()} yet`}>
              {LABELS[kind]}
            </span>
          );
        }
        return (
          <Link
            key={kind}
            href={note.href}
            className="section-link"
            aria-current={current === kind ? "page" : undefined}
          >
            {LABELS[kind]}
          </Link>
        );
      })}
    </span>
  );
}
