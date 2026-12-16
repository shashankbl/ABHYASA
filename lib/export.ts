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
import { MERMAID_CONFIG } from "./mermaid-theme";
import { DEFAULT_AUTHOR, SITE_TITLE } from "./site";
import { noteHeadings, type Heading } from "./toc";

/**
 * Turns one interactive document into a single .html file that can be hosted
 * anywhere (GitHub Pages, S3, any static server) or opened straight from disk.
 *
 * Inlined: the text, highlighted code, rendered math, sidenotes and the
 * manuscript styles. From jsDelivr, pinned to the versions this site runs: the
 * EB Garamond typeface, Mermaid and p5.js (only when the note uses them) and
 * the KaTeX stylesheet (only with math).
 *
 * Laid out like the site: contents on the left, text in the centre, sidenotes
 * in the right margin.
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
const GARAMOND_VERSION = process.env.ABHYASA_GARAMOND_VERSION;
const TIRO_VERSION = process.env.ABHYASA_TIRO_VERSION;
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

function fontLinks(): string {
  const garamond = ["400", "400-italic", "500", "600"].map(
    (weight) => `${CDN}/@fontsource/eb-garamond@${GARAMOND_VERSION}/${weight}.css`,
  );
  const tiro = `${CDN}/@fontsource/tiro-devanagari-sanskrit@${TIRO_VERSION}/400.css`;
  return [...garamond, tiro].map((href) => `<link rel="stylesheet" href="${href}">`).join("\n");
}

function liveScript(usesMermaid: boolean, usesP5: boolean): string {
  const parts: string[] = [];
  if (usesMermaid) {
    parts.push(`
const { default: mermaid } = await import("${CDN}/mermaid@${MERMAID_VERSION}/dist/mermaid.esm.min.mjs");
mermaid.initialize(${JSON.stringify(MERMAID_CONFIG)});
await document.fonts.ready;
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

function contentsNav(headings: Heading[]): string {
  if (headings.length === 0) return "";
  const items = headings
    .map((h) => `<li class="depth-${h.depth}"><a href="#${escapeHtml(h.id)}">${escapeHtml(h.text)}</a></li>`)
    .join("\n");
  return `<nav class="menu" aria-label="Contents">\n<p class="menu-heading">Contents</p>\n<ul>\n${items}\n</ul>\n</nav>`;
}

/** The parts of the site's frame a single document needs (see app/globals.css). */
const PAGE_STYLES = `
* { box-sizing: border-box; }
a { color: inherit; }
body { margin: 0; background: var(--desk); color: var(--ink); font-family: var(--font-serif); }
.masthead { text-align: center; padding-bottom: 1rem; margin-bottom: 2rem; border-bottom: 1px solid var(--rule);
  font-variant: small-caps; letter-spacing: .3em; color: var(--ink-faded); }
.columns { display: grid; grid-template-columns: minmax(10rem, 15rem) minmax(0, 1fr); gap: clamp(1.5rem, 3vw, 3.25rem); align-items: start; }
.columns.single { grid-template-columns: minmax(0, 1fr); }
.menu { position: sticky; top: 1.25rem; padding-right: .5rem; border-right: 1px solid var(--rule); font-size: .95rem; line-height: 1.4; }
.menu-heading { margin: 0 0 .8rem; font-variant: small-caps; letter-spacing: .12em; color: var(--rubric); }
.menu ul { list-style: none; margin: 0; padding: 0; }
.menu li { margin: .3rem 0; }
.menu .depth-3 { padding-left: .9rem; font-size: .9em; color: var(--ink-faded); }
.menu a { text-decoration: none; }
.menu a:hover { color: var(--rubric); }
.export-footer { margin-top: 4rem; padding-top: 1rem; border-top: 1px solid var(--rule); color: var(--ink-faded); font-style: italic; font-size: .9rem; text-align: center; }
@media (max-width: 60rem) {
  .columns { grid-template-columns: minmax(0, 1fr); }
  .menu { position: static; border-right: 0; border-bottom: 1px solid var(--rule); padding-bottom: .8rem; }
}
`;

export async function exportDocument(note: DocNote, subject: Subject): Promise<string> {
  const [body, headings] = await Promise.all([renderBody(note.body, note.format), noteHeadings(note)]);
  const usesMermaid = body.includes('class="mermaid"');
  const usesP5 = body.includes("p5-sketch");
  const usesMath = body.includes('class="katex');
  const styles = fs.readFileSync(path.join(process.cwd(), "styles", "prose.css"), "utf8");

  const title = escapeHtml(note.title);
  const author = escapeHtml(note.author || DEFAULT_AUTHOR);
  const description = note.description ? escapeHtml(note.description) : undefined;
  const marginalia = [
    `<p><span class="label">${escapeHtml(subject.title)}</span>${note.date ? `, <time datetime="${escapeHtml(note.date)}">${escapeHtml(note.date)}</time>` : ""}</p>`,
    note.tags.length
      ? `<p class="tags">${note.tags.map((t) => `<span class="tag">${escapeHtml(t)}</span>`).join("")}</p>`
      : "",
  ].join("");
  const nav = contentsNav(headings);

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light">
<title>${title}</title>
<meta name="author" content="${author}">
${description ? `<meta name="description" content="${description}">\n` : ""}<meta name="generator" content="${SITE_TITLE}">
${fontLinks()}
${usesMath ? `<link rel="stylesheet" href="${CDN}/katex@${KATEX_VERSION}/dist/katex.min.css" crossorigin="anonymous">\n` : ""}<style>
${styles}
${PAGE_STYLES}
</style>
</head>
<body>
<div class="leaf">
<header class="masthead">${escapeHtml(subject.title)}</header>
<div class="columns${nav ? "" : " single"}">
${nav}
<div class="margin-host">
<article class="with-margin">
<header class="note-header">
<aside class="marginnote marginalia">${marginalia}</aside>
<h1>${title}</h1>
<p class="byline">by <span class="author">${author}</span></p>
${description ? `<p class="note-description">${description}</p>\n` : ""}</header>
<div class="prose">
${body}
</div>
<footer class="export-footer">From the study notes of ${author}.</footer>
</article>
</div>
</div>
</div>
${liveScript(usesMermaid, usesP5)}</body>
</html>
`;
}
