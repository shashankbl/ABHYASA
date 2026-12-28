import type { Code, Root, RootContent } from "mdast";
import { fromMarkdown } from "mdast-util-from-markdown";
import { visit } from "unist-util-visit";

/**
 * remark: presenter notes. A fenced block whose language is `notes` holds
 * what to say on that slide:
 *
 *   ```notes
 *   Start with the question: how does *it* find *dog*?
 *   - point at the arcs
 *   ```
 *
 * It becomes `<aside class="presenter-notes">` with its text as Markdown
 * (emphasis, lists, links). Readers never see it (styles/prose.css hides it);
 * pressing P while presenting opens the presenter tab, which shows the notes
 * of the slide on screen (lib/slides.ts).
 */
export function remarkPresenterNotes() {
  return (tree: Root) => {
    visit(tree, "code", (node: Code, index, parent) => {
      if (node.lang !== "notes" || index === undefined || !parent) return;
      const notes = {
        type: "blockquote",
        data: { hName: "aside", hProperties: { className: ["presenter-notes"], ariaLabel: "Presenter notes" } },
        children: fromMarkdown(node.value).children,
      } as unknown as RootContent;
      (parent.children as RootContent[]).splice(index, 1, notes);
    });
  };
}
