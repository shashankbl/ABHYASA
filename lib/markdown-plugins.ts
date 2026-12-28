import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";
import rehypeSlug from "rehype-slug";
import type { PluggableList } from "unified";
import { rehypeAcademic, type ReferenceEntry } from "./academic";
import { rehypeShiki } from "./highlight";
import { remarkPresenterNotes } from "./presenter-notes";
import { rehypeSidenotes } from "./sidenotes";

/**
 * The plugins every note goes through, on the site (lib/mdx.tsx), in
 * downloaded HTML (lib/export.ts) and when listing headings (lib/toc.ts),
 * so all three agree.
 */
// (```notes fences become hidden presenter notes: lib/presenter-notes.ts.)
export const remarkPlugins: PluggableList = [remarkGfm, remarkMath, remarkPresenterNotes];

/** Runs first: gives headings the ids the contents menu links to. */
export const headingPlugins: PluggableList = [rehypeSlug];

/**
 * The rehype plugins; `references` is the chapter's References list, for a
 * section that cites from it without a list of its own.
 */
export function rehypePluginsFor(references?: ReferenceEntry[]): PluggableList {
  return [
    ...headingPlugins,
    rehypeSidenotes,
    // Numbered figures, tables, definitions and references (before KaTeX and
    // Shiki, so math and code are left alone).
    [rehypeAcademic, { references }],
    [rehypeKatex, { throwOnError: false, strict: "ignore" }],
    rehypeShiki,
  ];
}

export const rehypePlugins: PluggableList = rehypePluginsFor();
