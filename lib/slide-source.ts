/**
 * Where each slide's text is in a note's source, so the editor can edit one
 * slide at a time (`/edit?path=…&slide=N`). It splits the Markdown the way
 * `startPresentation` (lib/slides.ts) splits the rendered note:
 *
 * - a slide starts at a `##` or `###` heading and at a `---` rule (outside
 *   code fences, after the frontmatter);
 * - a heading with nothing under it yet keeps the next part on its slide;
 * - a note's first slide is its title (the frontmatter) with the text before
 *   the first heading. A chapter introduction has no title slide of its own:
 *   its opening text shares the chapter's slide.
 *
 * Think of it as the same cut marks drawn twice, once on the page and once on
 * the manuscript, so slide 3 on screen is part 3 of the file.
 */
export type SourceRange = { start: number; end: number };

const HEADING = /^#{2,3}\s/;
const RULE = /^ {0,3}(?:-[ \t]*){3,}$|^ {0,3}(?:\*[ \t]*){3,}$|^ {0,3}(?:_[ \t]*){3,}$/;
const FENCE = /^ {0,3}(`{3,}|~{3,})/;

export function sourceSlides(source: string, titleSlide: boolean): SourceRange[] {
  const lines = source.split("\n");
  const offsets: number[] = [];
  let at = 0;
  for (const line of lines) {
    offsets.push(at);
    at += line.length + 1;
  }

  // Skip the frontmatter.
  let first = 0;
  if (lines[0]?.trim() === "---") {
    const close = lines.findIndex((line, i) => i > 0 && line.trim() === "---");
    if (close > 0) first = close + 1;
  }

  // Each part: where it starts, and whether it has anything to show beyond headings.
  type Part = { line: number; content: boolean; rule: boolean };
  const parts: Part[] = [{ line: 0, content: titleSlide, rule: false }];
  let fence: string | null = null;
  let agent = false;
  let seenText = false;
  for (let i = first; i < lines.length; i++) {
    const line = lines[i];
    const part = parts[parts.length - 1];
    const open = FENCE.exec(line);
    if (fence) {
      if (open && open[1][0] === fence[0] && open[1].length >= fence.length && !line.trim().slice(open[1].length)) fence = null;
      else if (!agent) part.content = true;
      continue;
    }
    if (open) {
      fence = open[1];
      // An ```agent prompt is hidden from readers, so it doesn't count as something to show.
      agent = /^\s*agent\b/.test(line.trim().slice(open[1].length));
      if (!agent) part.content = true;
      continue;
    }
    if (HEADING.test(line)) {
      parts.push({ line: i, content: false, rule: false });
    } else if (RULE.test(line) && (i === first || !lines[i - 1].trim())) {
      parts.push({ line: i, content: false, rule: true });
    } else if (line.trim()) {
      // (A leading "# Title" is dropped from the page, so it shows nothing.)
      if (seenText || !/^#\s/.test(line)) part.content = true;
      seenText = true;
    }
  }

  // Merge the parts that would show only headings into the part after them,
  // as the page does; a rule breaks regardless.
  const starts: number[] = [];
  let pending = false;
  parts.forEach((part, i) => {
    if (i === 0 || !pending || part.rule) starts.push(part.line);
    pending = !part.content;
  });

  return starts.map((line, i) => ({
    start: offsets[line],
    end: i + 1 < starts.length ? offsets[starts[i + 1]] : source.length,
  }));
}

/** Footnote definitions elsewhere in the note, so a slide's preview can show its sidenotes. */
export function footnoteDefinitions(source: string, range: SourceRange): string {
  const outside = source.slice(0, range.start) + "\n" + source.slice(range.end);
  const definitions: string[] = [];
  const lines = outside.split("\n");
  for (let i = 0; i < lines.length; i++) {
    if (!/^\[\^[^\]]+\]:/.test(lines[i])) continue;
    const block = [lines[i]];
    while (i + 1 < lines.length && /^( {2,}|\t)\S/.test(lines[i + 1])) block.push(lines[++i]);
    definitions.push(block.join("\n"));
  }
  return definitions.join("\n\n");
}
