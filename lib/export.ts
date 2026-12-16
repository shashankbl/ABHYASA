import "server-only";
import fs from "node:fs";
import path from "node:path";
import type { Element, ElementContent, Properties, Root as HastRoot } from "hast";
import type { Root as MdastRoot } from "mdast";
import rehypeStringify from "rehype-stringify";
import remarkMdx from "remark-mdx";
import remarkParse from "remark-parse";
import remarkRehype from "remark-rehype";
import { unified } from "unified";
import { visit, SKIP } from "unist-util-visit";
import type { DocNote, Subject } from "./content";
import { rehypePlugins, remarkPlugins } from "./markdown-plugins";

/**
 * Turns one interactive document into a single .html file that can be hosted
 * anywhere (GitHub Pages, S3, any static server) or opened straight from disk.
 *
 * Inlined: the text, highlighted code, rendered math and the note styles.
 * From jsDelivr, pinned to the versions this site runs: Mermaid and p5.js
 * (only when the note uses them) and the KaTeX stylesheet (only with math).
 *
 * Built with unified rather than React, using the same remark and rehype
 * plugins as the site. MDX extras come through like this:
 *   - HTML-style tags (<details>, <div className="x">) are kept.
 *   - Custom components (<Callout>…</Callout>) keep their children only.
 *   - {expressions} and import/export lines are dropped.
 */

const MERMAID_VERSION = process.env.ABHYASA_MERMAID_VERSION;
const P5_VERSION = process.env.ABHYASA_P5_VERSION;
const KATEX_VERSION = process.env.ABHYASA_KATEX_VERSION;
const CDN = "https://cdn.jsdelivr.net/npm";

/* ----------------------------------------------------------------------- */
/* Plugins                                                                  */
/* ----------------------------------------------------------------------- */

type JsxAttribute = { type: string; name?: string; value?: unknown };
type JsxNode = {
  type: "mdxJsxFlowElement" | "mdxJsxTextElement";
  name: string | null;
  attributes: JsxAttribute[];
  children: unknown[];
  data?: { hName?: string; hProperties?: Properties };
};

const DROPPED = new Set(["mdxFlowExpression", "mdxTextExpression", "mdxjsEsm"]);

/** remark: make MDX syntax plain HTML that remark-rehype understands. */
function remarkPlainMdx() {
  return (tree: MdastRoot) => {
    visit(tree, (node, index, parent) => {
      if (!parent || index === undefined) return;
      if (DROPPED.has(node.type)) {
        parent.children.splice(index, 1);
        return [SKIP, index];
      }
      if (node.type !== "mdxJsxFlowElement" && node.type !== "mdxJsxTextElement") return;

      const jsx = node as unknown as JsxNode;
      const flow = jsx.type === "mdxJsxFlowElement";
      const isHtml = jsx.name !== null && /^[a-z]/.test(jsx.name);
      const properties: Properties = {};
      if (isHtml) {
        for (const attribute of jsx.attributes) {
          if (attribute.type !== "mdxJsxAttribute" || !attribute.name) continue;
          if (attribute.value === null || attribute.value === undefined) properties[attribute.name] = true;
          else if (typeof attribute.value === "string") properties[attribute.name] = attribute.value;
        }
      } else {
        properties.className = ["mdx-component"];
      }
      // An unknown mdast node with children becomes this element in hast.
      jsx.data = { hName: isHtml ? jsx.name! : flow ? "div" : "span", hProperties: properties };
    });
  };
}

function textOf(node: ElementContent): string {
  if (node.type === "text") return node.value;
  if (node.type === "element") return node.children.map(textOf).join("");
  return "";
}

/** rehype: ```mermaid and ```p5 fences become markup the page script brings to life. */
function rehypeLiveFences() {
  return (tree: HastRoot) => {
    visit(tree, "element", (node: Element, index, parent) => {
      if (node.tagName !== "pre" || !parent || index === undefined) return;
      const code = node.children.find((c): c is Element => c.type === "element" && c.tagName === "code");
      const classes = (code?.properties?.className as string[] | undefined) ?? [];
      const source = code ? textOf(code).replace(/\n$/, "") : "";

      if (classes.includes("language-mermaid")) {
        parent.children[index] = {
          type: "element",
          tagName: "figure",
          properties: { className: ["live-block", "mermaid-block"] },
          children: [
            { type: "element", tagName: "pre", properties: { className: ["mermaid"] }, children: [{ type: "text", value: source }] },
          ],
        };
      } else if (classes.includes("language-p5")) {
        parent.children[index] = {
          type: "element",
          tagName: "figure",
          properties: { className: ["live-block", "p5-block", "p5-sketch"], dataCode: source },
          children: [],
        };
      }
    });
  };
}

/** rehype: tables scroll sideways on narrow screens, as on the site. */
function rehypeScrollTables() {
  return (tree: HastRoot) => {
    visit(tree, "element", (node: Element, index, parent) => {
      if (node.tagName !== "table" || !parent || index === undefined) return;
      parent.children[index] = {
        type: "element",
        tagName: "div",
        properties: { className: ["table-scroll"] },
        children: [node],
      };
      return SKIP;
    });
  };
}

async function renderBody(source: string, format: "mdx" | "md"): Promise<string> {
  const file = await unified()
    .use(remarkParse)
    .use(format === "mdx" ? [remarkMdx] : [])
    .use(remarkPlugins)
    .use(remarkPlainMdx)
    .use(remarkRehype)
    .use(rehypeLiveFences)
    .use(rehypePlugins)
    .use(rehypeScrollTables)
    .use(rehypeStringify)
    .process(source);
  return String(file);
}

/* ----------------------------------------------------------------------- */
/* Page                                                                     */
/* ----------------------------------------------------------------------- */

function escapeHtml(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function liveScript(usesMermaid: boolean, usesP5: boolean): string {
  const parts: string[] = [];
  if (usesMermaid) {
    parts.push(`
const { default: mermaid } = await import("${CDN}/mermaid@${MERMAID_VERSION}/dist/mermaid.esm.min.mjs");
mermaid.initialize({
  startOnLoad: false,
  securityLevel: "strict",
  theme: matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "default",
});
await mermaid.run({ querySelector: "pre.mermaid", suppressErrors: true });`);
  }
  if (usesP5) {
    parts.push(`
const { default: p5 } = await import("${CDN}/p5@${P5_VERSION}/lib/p5.esm.min.js");
for (const el of document.querySelectorAll(".p5-sketch")) {
  try {
    const body = new Function("p", "width", el.dataset.code);
    new p5((p) => body(p, el.clientWidth), el);
  } catch (err) {
    const note = document.createElement("figcaption");
    note.className = "live-error";
    note.textContent = "This sketch stopped with an error: " + err.message;
    el.append(note);
  }
}`);
  }
  return parts.length ? `<script type="module">${parts.join("\n")}\n</script>\n` : "";
}

const PAGE_STYLES = `
body { margin: 0; background: var(--bg); color: var(--fg); font-family: var(--font-sans); }
main { max-width: 46rem; margin: 0 auto; padding: 3rem 1.25rem 5rem; }
.note-header { margin-bottom: 2.5rem; padding-bottom: 1.5rem; border-bottom: 1px solid var(--border); }
.note-header h1 { font-size: 2.2rem; line-height: 1.15; letter-spacing: -0.02em; margin: 0 0 .5rem; }
.note-header p { margin: 0 0 .75rem; color: var(--muted); }
.export-footer { margin-top: 4rem; color: var(--muted); font-size: .85rem; }
`;

export async function exportDocument(note: DocNote, subject: Subject): Promise<string> {
  const body = await renderBody(note.body, note.format);
  const usesMermaid = body.includes('class="mermaid"');
  const usesP5 = body.includes("p5-sketch");
  const usesMath = body.includes('class="katex');
  const styles = fs.readFileSync(path.join(process.cwd(), "styles", "prose.css"), "utf8");

  const title = escapeHtml(note.title);
  const description = note.description ? escapeHtml(note.description) : undefined;
  const meta = [subject.title, note.date, ...note.tags].filter(Boolean).map((v) => escapeHtml(String(v)));

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title>
${description ? `<meta name="description" content="${description}">\n` : ""}<meta name="generator" content="ABHYASA">
${usesMath ? `<link rel="stylesheet" href="${CDN}/katex@${KATEX_VERSION}/dist/katex.min.css" crossorigin="anonymous">\n` : ""}<style>
${styles}
${PAGE_STYLES}
</style>
</head>
<body>
<main>
<header class="note-header">
<h1>${title}</h1>
${description ? `<p>${description}</p>\n` : ""}${meta.length ? `<p class="note-meta">${meta.join(" · ")}</p>\n` : ""}</header>
<article class="prose">
${body}
</article>
<footer class="export-footer">Exported from ABHYASA.</footer>
</main>
${liveScript(usesMermaid, usesP5)}</body>
</html>
`;
}
