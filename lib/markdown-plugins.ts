import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";
import type { PluggableList } from "unified";
import { rehypeShiki } from "./highlight";

/**
 * The plugins every note goes through, on the site (lib/mdx.tsx) and in
 * downloaded HTML (lib/export.ts) alike, so both read the same.
 */
export const remarkPlugins: PluggableList = [remarkGfm, remarkMath];

export const rehypePlugins: PluggableList = [
  [rehypeKatex, { throwOnError: false, strict: "ignore" }],
  rehypeShiki,
];
