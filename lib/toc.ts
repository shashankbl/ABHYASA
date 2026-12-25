import "server-only";
import type { Element, Root } from "hast";
import { toString } from "hast-util-to-string";
import remarkMdx from "remark-mdx";
import remarkParse from "remark-parse";
import remarkRehype from "remark-rehype";
import { unified } from "unified";
import { visit } from "unist-util-visit";
import { joinSource, type Note } from "./content";
import { headingPlugins, remarkPlugins } from "./markdown-plugins";
import { rehypeSidenotes } from "./sidenotes";
import { jupyterDisplayMath } from "./notebook";

/**
 * Section headings (## and ###) of a note, for the "On this page" list in the
 * left menu. Ids come from the same plugins that render the page, so the
 * links always land.
 */

export type Heading = { id: string; text: string; depth: 2 | 3 };

/** a, b, …, z, aa, ab, … (CSS's lower-alpha). */
export function letter(n: number): string {
  let out = "";
  while (n > 0) {
    n -= 1;
    out = String.fromCharCode(97 + (n % 26)) + out;
    n = Math.floor(n / 26);
  }
  return out;
}

/**
 * Sub-section labels as the page prints them (styles/prose.css letters ## as
 * a, b, … and numbers ### under it a.1, a.2, …): within a section, which the
 * menu numbers 1.1, 1.2, …
 */
export function sectionNumbers(headings: Heading[]): string[] {
  let h2 = 0;
  let h3 = 0;
  return headings.map((heading) => {
    if (heading.depth === 2) {
      h2 += 1;
      h3 = 0;
      return letter(h2);
    }
    h3 += 1;
    return `${letter(h2)}.${h3}`;
  });
}

/** The h2/h3 headings of a Markdown or MDX text, with the ids the page gives them. */
export async function headingsOf(source: string, format: "mdx" | "md"): Promise<Heading[]> {
  const processor = unified()
    .use(remarkParse)
    .use(format === "mdx" ? [remarkMdx] : [])
    .use(remarkPlugins)
    .use(remarkRehype)
    .use(headingPlugins)
    // Footnotes become sidenotes on the page, so their "Footnotes" heading isn't a section.
    .use(rehypeSidenotes);
  const tree = (await processor.run(processor.parse(source))) as Root;

  const headings: Heading[] = [];
  visit(tree, "element", (node: Element) => {
    if ((node.tagName === "h2" || node.tagName === "h3") && typeof node.properties?.id === "string") {
      headings.push({ id: node.properties.id, text: toString(node).trim(), depth: node.tagName === "h2" ? 2 : 3 });
    }
  });
  return headings;
}

export async function noteHeadings(note: Note): Promise<Heading[]> {
  if (note.kind === "doc") return headingsOf(note.body, note.format);
  const cells = note.notebook.cells.filter((cell) => cell.cell_type === "markdown");
  const perCell = await Promise.all(cells.map((cell) => headingsOf(jupyterDisplayMath(joinSource(cell.source)), "md")));
  return perCell.flat();
}
