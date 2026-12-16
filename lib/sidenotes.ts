import type { Element, ElementContent, Root } from "hast";
import { toString } from "hast-util-to-string";
import { visit, SKIP } from "unist-util-visit";
import type { VFile } from "vfile";

/**
 * Rehype plugin: Markdown footnotes become sidenotes in the right margin.
 *
 *   Gradient descent is old.[^cauchy]
 *   [^cauchy]: Cauchy described it in 1847.
 *
 * Each reference becomes, in place,
 *
 *   <label class="sidenote-number" for="…"></label>
 *   <input type="checkbox" class="sidenote-toggle" id="…">
 *   <span class="sidenote">Cauchy described it in 1847.</span>
 *
 * and the footnote list at the end is removed. CSS floats the note into the
 * margin beside its line and numbers notes across the whole page; on narrow
 * screens, tapping the number opens the note inline (the checkbox needs no JS).
 * A sidenote sits inside a paragraph, so only inline content is kept:
 * paragraphs become runs of text separated by line breaks, other blocks
 * become their plain text.
 */

function hash(text: string): string {
  let h = 5381;
  for (let i = 0; i < text.length; i++) h = ((h << 5) + h + text.charCodeAt(i)) | 0;
  return (h >>> 0).toString(36);
}

function isElement(node: unknown, tagName?: string): node is Element {
  return (
    typeof node === "object" &&
    node !== null &&
    (node as Element).type === "element" &&
    (tagName === undefined || (node as Element).tagName === tagName)
  );
}

/** Inline content of a footnote definition, without its ↩ back-link. */
function inlineContent(item: Element): ElementContent[] {
  const out: ElementContent[] = [];
  for (const child of item.children) {
    if (!isElement(child)) continue;
    const inline: ElementContent[] =
      child.tagName === "p"
        ? child.children.filter((c) => !(isElement(c, "a") && c.properties?.dataFootnoteBackref !== undefined))
        : [{ type: "text", value: toString(child) }];
    if (out.length) out.push({ type: "element", tagName: "br", properties: {}, children: [] });
    out.push(...inline);
  }
  // Drop the space that preceded the removed back-link.
  const last = out[out.length - 1];
  if (last?.type === "text") last.value = last.value.trimEnd();
  return out;
}

export function rehypeSidenotes() {
  return (tree: Root, file: VFile) => {
    const notes = new Map<string, ElementContent[]>();

    // 1. Collect the definitions from <section data-footnotes> and remove it.
    visit(tree, "element", (node: Element, index, parent) => {
      if (node.tagName !== "section" || node.properties?.dataFootnotes === undefined) return;
      visit(node, "element", (item: Element) => {
        if (item.tagName === "li" && typeof item.properties?.id === "string") {
          notes.set(item.properties.id.replace(/^.*fn-/, ""), inlineContent(item));
        }
      });
      if (parent && index !== undefined) {
        parent.children.splice(index, 1);
        return [SKIP, index];
      }
    });
    if (notes.size === 0) return;

    // 2. Replace each <sup><a data-footnote-ref href="#…fn-x"></a></sup>.
    const prefix = `sn-${hash(String(file.value ?? ""))}`;
    let count = 0;
    visit(tree, "element", (node: Element, index, parent) => {
      if (node.tagName !== "sup" || !parent || index === undefined) return;
      const link = node.children.find((c): c is Element => isElement(c, "a"));
      if (!link || link.properties?.dataFootnoteRef === undefined) return;
      const label = String(link.properties.href ?? "").replace(/^.*fn-/, "");
      const content = notes.get(label);
      if (!content) return;

      const id = `${prefix}-${++count}`;
      parent.children.splice(
        index,
        1,
        { type: "element", tagName: "label", properties: { className: ["sidenote-number"], htmlFor: [id] }, children: [] },
        { type: "element", tagName: "input", properties: { type: "checkbox", id, className: ["sidenote-toggle"] }, children: [] },
        { type: "element", tagName: "span", properties: { className: ["sidenote"] }, children: content },
      );
      return [SKIP, index + 3];
    });
  };
}
