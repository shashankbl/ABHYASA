/** Site-wide settings. */

export const SITE_TITLE = "Abhyasa";
export const SITE_TITLE_DEVANAGARI = "अभ्यास";

/**
 * Shown under every note's title unless the note names its own author
 * (`author:` in frontmatter, or `metadata.abhyasa.author` / `metadata.authors`
 * in a notebook).
 */
export const DEFAULT_AUTHOR = "Shashank Bangalore Lakshman";

/**
 * How to cite a note, as at the end of a paper: Author. “Title.” <Subject>
 * notes, date. (The site's name stays off the slides.)
 */
export function citation(note: { author: string; title: string; date?: string }, subject: string): string {
  return `${note.author}. \u201c${note.title}.\u201d ${subject} notes${note.date ? `, ${note.date}` : ""}.`;
}

/** The copyright holder named in the footer. */
export const SITE_OWNER = "Shashank Bangalore Lakshman";
