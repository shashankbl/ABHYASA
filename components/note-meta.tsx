import type { NoteSummary } from "@/lib/content";

export function NoteMeta({ note }: { note: Pick<NoteSummary, "date" | "tags"> }) {
  if (!note.date && note.tags.length === 0) return null;
  return (
    <p className="note-meta">
      {note.date && <time dateTime={note.date}>{note.date}</time>}
      {note.tags.map((tag) => (
        <span key={tag} className="tag">
          {tag}
        </span>
      ))}
    </p>
  );
}
