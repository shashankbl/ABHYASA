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
import { type DocNote, getSection, listChapters, readChapterReferences, slideCrumbs, type Subject } from "./content";
import { rehypePlugins, remarkPlugins } from "./markdown-plugins";
import { fontStylesheetLinks } from "./fonts";
import { mermaidConfig } from "./mermaid-theme";
import { DEFAULT_AUTHOR, SITE_OWNER, SITE_TITLE } from "./site";
import { startPresentation } from "./slides";
import {
  DEFAULT_THEME,
  SKETCH_PALETTES,
  THEME_INIT_SCRIPT,
  THEME_STORAGE_KEY,
} from "./theme";
import { noteHeadings, sectionNumbers, type Heading } from "./toc";

/**
 * Turns one interactive document into a single .html file that can be hosted
 * anywhere (GitHub Pages, S3, any static server) or opened straight from disk.
 *
 * Inlined: the text, highlighted code, rendered math, sidenotes and the
 * styles. From jsDelivr, pinned to the versions this site runs: the Lato,
 * Noto Sans (Greek), JetBrains Mono and Noto Sans Devanagari typefaces, Mermaid and p5.js (only when
 * the note uses them) and the KaTeX stylesheet (only with math).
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

/** rehype: ```mermaid and ```p5 fences become markup the page script brings to life; ```agent prompts are dropped. */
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
      } else if (classes.includes("language-agent")) {
        // Prompts for an AI code editor stay out of downloads.
        parent.children.splice(index, 1);
        return [SKIP, index];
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

/** Flips data-theme on <html> and remembers it, as the site's ThemeToggle does. */
const THEME_TOGGLE_SCRIPT = `
document.querySelector(".theme-toggle").addEventListener("click", () => {
  const next = document.documentElement.dataset.theme === "light" ? "dark" : "light";
  document.documentElement.dataset.theme = next;
  try { localStorage.setItem(${JSON.stringify(THEME_STORAGE_KEY)}, next); } catch (e) {}
});`;

/** Slides, as on the site: the same presenter (lib/slides.ts), inlined. */
const PRESENT_BUTTONS = `<div class="present-buttons" role="group" aria-label="Present"><button type="button" class="present-button" data-present="window" title="Present in this window"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="12" rx="1.5"/><path d="M8 20h8M12 16v4"/></svg>Present</button><button type="button" class="present-button" data-present="full" title="Present full screen"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/></svg>Full screen</button></div>`;

/** Opens as slides on the page, as on the site. */
const PRESENT_SCRIPT = `
const startPresentation = ${String(startPresentation)};
const host = document.querySelector(".margin-host");
const owner = ${JSON.stringify(SITE_OWNER)};
for (const button of document.querySelectorAll("[data-present]")) {
  button.addEventListener("click", () => startPresentation(host, button.dataset.present, owner));
}
startPresentation(host, "page", owner);`;

const THEME_TOGGLE_BUTTON = `<button type="button" class="theme-toggle" aria-label="Switch theme" title="Switch theme">
<svg class="icon-sun" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4.2"/><path d="M12 2.5v2.2M12 19.3v2.2M4.6 4.6l1.6 1.6M17.8 17.8l1.6 1.6M2.5 12h2.2M19.3 12h2.2M4.6 19.4l1.6-1.6M17.8 6.2l1.6-1.6"/></svg>
<svg class="icon-moon" viewBox="0 0 24 24" aria-hidden="true"><path d="M20.5 14.2A8.5 8.5 0 0 1 9.8 3.5a8.5 8.5 0 1 0 10.7 10.7Z"/></svg>
</button>`;

function liveScript(usesMermaid: boolean, usesP5: boolean): string {
  const parts: string[] = [
    `const themeNow = () => (document.documentElement.dataset.theme === "light" ? "light" : "dark");
const onThemeChange = (fn) =>
  new MutationObserver(fn).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });`,
  ];
  if (usesMermaid) {
    parts.push(`
const { default: mermaid } = await import("${CDN}/mermaid@${MERMAID_VERSION}/dist/mermaid.esm.min.mjs");
const mermaidConfigs = ${JSON.stringify({ light: mermaidConfig("light"), dark: mermaidConfig("dark") })};
// Keep each diagram's source, so it can be drawn again in the other theme.
const diagrams = [...document.querySelectorAll("pre.mermaid")].map((el) => [el, el.textContent]);
async function drawDiagrams() {
  mermaid.initialize(mermaidConfigs[themeNow()]);
  for (const [el, source] of diagrams) {
    el.removeAttribute("data-processed");
    el.textContent = source;
  }
  await mermaid.run({ nodes: diagrams.map(([el]) => el), suppressErrors: true });
}
await document.fonts.ready;
await drawDiagrams();
onThemeChange(drawDiagrams);`);
  }
  if (usesP5) {
    parts.push(`
const { default: p5 } = await import("${CDN}/p5@${P5_VERSION}/lib/p5.esm.min.js");
const palettes = ${JSON.stringify(SKETCH_PALETTES)};
const paletteNow = () => ({ dark: themeNow() === "dark", ...structuredClone(palettes[themeNow()]) });
// Sketches read \`theme\` in draw(), so updating it in place recolours them.
const theme = paletteNow();
onThemeChange(() => Object.assign(theme, paletteNow()));
for (const el of document.querySelectorAll(".p5-sketch")) {
  try {
    const body = new Function("p", "width", "theme", el.dataset.code);
    new p5((p) => body(p, el.clientWidth, theme), el);
  } catch (err) {
    const note = document.createElement("figcaption");
    note.className = "live-error";
    note.textContent = "This sketch stopped with an error: " + err.message;
    el.append(note);
  }
}`);
  }
  return `<script type="module">${parts.join("\n")}\n</script>\n`;
}

function contentsNav(headings: Heading[]): string {
  if (headings.length === 0) return "";
  const numbers = sectionNumbers(headings);
  const items = headings
    .map(
      (h, i) =>
        `<li class="depth-${h.depth}"><span class="section-number">${numbers[i]}</span><a href="#${escapeHtml(h.id)}">${escapeHtml(h.text)}</a></li>`,
    )
    .join("\n");
  return `<nav class="menu" aria-label="Contents">\n${PRESENT_BUTTONS}\n<p class="menu-heading">Contents</p>\n<ul>\n${items}\n</ul>\n</nav>`;
}

/** The parts of the site's frame a single document needs (see app/globals.css). */
const PAGE_STYLES = `
* { box-sizing: border-box; }
a { color: inherit; }
html { scroll-padding-top: 16px; }
body { margin: 0; background: var(--paper); color: var(--ink); font-family: var(--font-text); }
.masthead { display: flex; align-items: center; justify-content: space-between; gap: 1rem;
  padding-bottom: .6rem; margin-bottom: 2.5rem; border-bottom: 1px solid var(--rule);
  font-size: .8rem; text-transform: uppercase; letter-spacing: .08em; color: var(--ink-soft); }
.theme-toggle { display: inline-grid; place-items: center; width: 2rem; height: 2rem; padding: 0; border: 1px solid transparent;
  border-radius: 50%; background: none; color: var(--ink-soft); cursor: pointer; }
.theme-toggle:hover { color: var(--accent); border-color: var(--rule); }
.theme-toggle svg { width: 1.15rem; height: 1.15rem; fill: none; stroke: currentColor; stroke-width: 1.6; stroke-linecap: round; stroke-linejoin: round; }
:root[data-theme="dark"] .icon-moon, :root[data-theme="light"] .icon-sun { display: none; }
:root[data-theme="dark"] .nb-image { mix-blend-mode: normal; filter: invert(.92) hue-rotate(180deg); }
.columns { display: grid; grid-template-columns: minmax(10rem, 15rem) minmax(0, 1fr); gap: clamp(1.5rem, 3.5vw, 3.75rem); align-items: start; }
.columns.single { grid-template-columns: minmax(0, 1fr); }
.menu { position: sticky; top: 1.25rem; padding-right: .5rem; font-size: 1rem; line-height: 1.35; }
.menu-heading { margin: 0 0 .8rem; font-size: .8rem; text-transform: uppercase; letter-spacing: .08em; color: var(--ink-soft); }
.menu ul { list-style: none; margin: 0; padding: 0; }
.menu li { display: flex; gap: .45rem; margin: .25rem 0; }
.menu .section-number { flex: none; min-width: 1.6rem; font-variant-numeric: tabular-nums; color: var(--ink-soft); }
.menu .depth-3 { padding-left: .6rem; font-size: .92em; }
.menu a { text-decoration: none; }
.menu a:hover { color: var(--accent); }
.present-buttons button { color: var(--accent); text-transform: uppercase; letter-spacing: .07em; font-size: .78em; }
.present-buttons button:hover { text-decoration: underline; }
.export-footer { margin-top: 4rem; padding-top: .8rem; border-top: 1px solid var(--rule); color: var(--ink-soft); font-style: italic; font-size: 1rem; }
@media (max-width: 60rem) {
  .columns { grid-template-columns: minmax(0, 1fr); }
  .menu { position: static; border-bottom: 1px solid var(--rule); padding-bottom: .8rem; }
}
`;

export async function exportDocument(note: DocNote, subject: Subject): Promise<string> {
  // A section's download carries its chapter's References list at the end.
  const references = note.slug.length >= 2 ? readChapterReferences(subject.slug, note.slug[0]) : undefined;
  const source = references ? `${note.body}\n\n${references.body}` : note.body;
  const [body, headings] = await Promise.all([renderBody(source, note.format), noteHeadings(note)]);
  const usesMermaid = body.includes('class="mermaid"');
  const usesP5 = body.includes("p5-sketch");
  const usesMath = body.includes('class="katex');
  const styles = fs.readFileSync(path.join(process.cwd(), "styles", "prose.css"), "utf8");

  const title = escapeHtml(note.title);
  const author = escapeHtml(note.author || DEFAULT_AUTHOR);
  const description = note.description ? escapeHtml(note.description) : undefined;
  const nav = contentsNav(headings);
  // Each slide's header line: notes · chapter · section, as on the site.
  const chapter = listChapters(note.subject).find((c) => c.slug && c.slug === note.topic[0]);
  const section = getSection(note.subject, note.slug);
  const crumbs = slideCrumbs(note.subject, chapter, { href: section?.href ?? note.href, title: note.title });
  const marginalia = [
    // Present / Full screen sit at the top of the contents, or here when there are none.
    nav ? "" : PRESENT_BUTTONS,
    `<p><span class="label">${escapeHtml(subject.title)}</span>${note.date ? `, <time datetime="${escapeHtml(note.date)}">${escapeHtml(note.date)}</time>` : ""}</p>`,
    note.tags.length
      ? `<p class="tags">${note.tags.map((t) => `<span class="tag">${escapeHtml(t)}</span>`).join("")}</p>`
      : "",
  ].join("");

  return `<!DOCTYPE html>
<html lang="en" translate="no" data-theme="${DEFAULT_THEME}">
<head>
<meta charset="utf-8">
<meta name="google" content="notranslate">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="dark light">
<script>${THEME_INIT_SCRIPT}</script>
<title>${title}</title>
<meta name="author" content="${author}">
${description ? `<meta name="description" content="${description}">\n` : ""}<meta name="generator" content="${SITE_TITLE}">
${fontStylesheetLinks()}
${usesMath ? `<link rel="stylesheet" href="${CDN}/katex@${KATEX_VERSION}/dist/katex.min.css" crossorigin="anonymous">\n` : ""}<style>
${styles}
${PAGE_STYLES}
</style>
</head>
<body>
<div class="leaf">
<header class="masthead"><span>${escapeHtml(subject.title)}</span>${THEME_TOGGLE_BUTTON}</header>
<div class="columns${nav ? "" : " single"}">
${nav}
<div class="margin-host">
<article class="with-margin" data-slides data-slide-crumbs="${escapeHtml(crumbs)}">
<header class="note-header">
<aside class="marginnote marginalia">${marginalia}</aside>
<h1>${title}</h1>
<p class="byline">by <span class="author">${author}</span></p>
${description ? `<p class="note-description"><span class="abstract-label">Abstract.</span>${description}</p>\n` : ""}</header>
<div class="prose">
${body}
</div>
<footer class="export-footer">From the study notes of ${author}.</footer>
</article>
</div>
</div>
</div>
<script>${THEME_TOGGLE_SCRIPT}${PRESENT_SCRIPT}</script>
${liveScript(usesMermaid, usesP5)}</body>
</html>
`;
}
