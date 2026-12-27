import type { Element, ElementContent, Root, RootContent, Text } from "hast";
import { visit } from "unist-util-visit";
import { visitParents } from "unist-util-visit-parents";

/**
 * rehype: the apparatus of an academic paper, written in plain Markdown.
 *
 *   Figures  Every diagram (```mermaid, ```p5) and image is labelled
 *            "Figure N." underneath, numbered through the note; a paragraph
 *            starting "Figure:" right after it adds its caption.
 *   Tables   A paragraph starting "Table:" just before (or after) a table
 *            becomes "Table N. caption" above it.
 *   Blocks   A quote opening with **Definition**, **Theorem**, **Lemma**,
 *            **Proposition**, **Corollary**, **Example** or **Remark** is
 *            numbered ("Definition 2 (Learning rate). …"); **Proof** ends in ∎.
 *   Lists    Lines starting (a), (b), … (or a., b., … or a), b), …) in a
 *            paragraph become a lettered
 *            list, as in a paper (Markdown itself only numbers or bullets).
 *   Pointers A paragraph starting "More in …", "More on …" or "See also …"
 *            moves into the margin beside the paragraph before it, as a
 *            note with a bulb icon.
 *   Citing   [@key] (or [@a; @b]) becomes [1] (or [1, 2]), linked to the
 *            entry "- [@key] Author, Title, …" in a section headed References,
 *            which is numbered in the order it lists them. Citations belong
 *            in footnotes ("[^x]: Vaswani et al., 2017 [@vaswani2017]."); one
 *            written in the running text is made into such a footnote here,
 *            so every citation reads the same and shows its source.
 *
 * Display equations are numbered by CSS (styles/prose.css). Numbers count
 * through one rendered text: a whole document, or one notebook cell.
 */
/** A reference from a chapter's list: its key, and its link if it has one. */
export type ReferenceEntry = { key: string; link?: string; label?: string };

/**
 * The entries of a References list written in Markdown ("- [@key] …"), in
 * order, each with its first link: the chapter's list, which its sections
 * cite from without a list of their own.
 */
export function parseReferences(markdown: string): ReferenceEntry[] {
  const entries: ReferenceEntry[] = [];
  for (const line of markdown.split("\n")) {
    const match = /^\s*[-*]\s+\[@([\w:.-]+)\]/.exec(line);
    if (!match) continue;
    let link: string | undefined;
    const open = line.indexOf("](", match[0].length);
    if (open >= 0) {
      // The URL runs to the ")" that balances its "(" (a DOI may hold brackets).
      let depth = 0, end = open + 2;
      for (; end < line.length; end++) {
        if (line[end] === "(") depth++;
        else if (line[end] === ")" && depth-- === 0) break;
      }
      link = line.slice(open + 2, end).trim() || undefined;
    }
    // The authors run from the key to the title's "[".
    const title = line.indexOf("[", match[0].length);
    const label = authorYear(title >= 0 ? line.slice(match[0].length, title).replace(/<[^>]*>/g, "") : "", line);
    entries.push({ key: match[1], link, label });
  }
  return entries;
}

/**
 * "Vaswani et al., 2017" from an entry's authors ("A. Vaswani, N. Shazeer, …
 * and I. Polosukhin.") and its text (the year is its last one): one author by
 * surname, two joined by "and", more as "et al.". Initials ("M.-W.") are
 * dropped, so "K. Spärck Jones" is "Spärck Jones".
 */
function authorYear(authors: string, text: string): string | undefined {
  const names = authors.trim().replace(/\.$/, "").split(/,\s*|\s+and\s+/).map((name) => name.trim()).filter(Boolean);
  const surname = (name: string) => name.split(/\s+/).filter((part) => !/\.$/.test(part)).join(" ");
  const year = [...text.matchAll(/\b(1[5-9]\d\d|20\d\d)\b/g)].pop()?.[1];
  if (!names.length || !year) return undefined;
  const who = names.length === 1 ? surname(names[0]) : names.length === 2 ? `${surname(names[0])} and ${surname(names[1])}` : `${surname(names[0])} et al.`;
  return `${who}, ${year}`;
}

export function rehypeAcademic(options: { references?: ReferenceEntry[] } = {}) {
  return (tree: Root) => {
    const references = collectReferences(tree);
    // Keys from the chapter's list, numbered after any listed here.
    for (const { key, link, label } of options.references ?? []) {
      if (references.has(key)) continue;
      references.set(key, references.size + 1);
      if (link) references.links!.set(key, link);
      if (label) references.labels!.set(key, label);
    }
    letterLists(tree);
    marginPointers(tree);
    captionFigures(tree);
    numberEnvironments(tree);
    linkCitations(tree, references);
  };
}

type Parent = Root | Element;

const isElement = (node: RootContent | ElementContent | undefined, tag?: string): node is Element =>
  node?.type === "element" && (tag === undefined || node.tagName === tag);

const isBlank = (node: RootContent | ElementContent) => node.type === "text" && node.value.trim() === "";

function classes(node: Element): string[] {
  const value: unknown = node.properties?.className;
  if (Array.isArray(value)) return value.map(String);
  return typeof value === "string" ? value.split(" ") : [];
}

function textOf(node: RootContent | ElementContent): string {
  if (node.type === "text") return node.value;
  if (node.type === "element") return node.children.map(textOf).join("");
  return "";
}

/** The element children of `parent`, with the indexes they sit at. */
function elementsOf(parent: Parent): { node: Element; index: number }[] {
  return parent.children.flatMap((node, index) => (isElement(node) ? [{ node, index }] : []));
}

/* ----------------------------------------------------------------------- */
/* Lettered lists                                                           */
/* ----------------------------------------------------------------------- */

/** "(a) ", "a. " or "a) " at the start of a line. */
const LETTER = /^\s*(?:\(([a-z])\)|([a-z])[.)])\s+/;

/** A paragraph's inline content, split into its source lines. */
function linesOf(node: Element): ElementContent[][] {
  const lines: ElementContent[][] = [[]];
  for (const child of node.children) {
    if (child.type !== "text" || !child.value.includes("\n")) {
      lines[lines.length - 1].push(child);
      continue;
    }
    child.value.split("\n").forEach((part, i) => {
      if (i > 0) lines.push([]);
      if (part) lines[lines.length - 1].push({ type: "text", value: part });
    });
  }
  return lines;
}

/**
 * "ML takes three approaches:\n(a) Supervised …\n(b) …" becomes the opening
 * line as a paragraph, then an ordered list shown (a), (b), (c). Lines that
 * don't start with a letter continue the item above.
 */
function letterLists(tree: Root) {
  visit(tree, "element", (node: Element, index, parent) => {
    if (node.tagName !== "p" || index === undefined || !parent) return;
    const lines = linesOf(node);
    const letterAt = (line: ElementContent[]) => {
      const match = line[0]?.type === "text" ? LETTER.exec(line[0].value) : null;
      return match ? (match[1] ?? match[2]) : undefined;
    };
    const first = lines.findIndex((line) => letterAt(line) === "a");
    if (first < 0 || !lines.slice(first + 1).some((line) => letterAt(line) === "b")) return;

    const items: ElementContent[][] = [];
    let expected = "a".charCodeAt(0);
    for (const line of lines.slice(first)) {
      const letter = letterAt(line);
      if (letter && letter.charCodeAt(0) === expected) {
        const head = line[0] as Text;
        items.push([{ type: "text", value: head.value.replace(LETTER, "") }, ...line.slice(1)]);
        expected++;
      } else if (items.length) {
        items[items.length - 1].push({ type: "text", value: "\n" }, ...line);
      }
    }
    const intro = lines.slice(0, first);
    const replacement: Element[] = [];
    // A list written straight under its sentence (no blank line) stays with
    // it: the sentence is a lead-in, and the list follows it closely instead
    // of starting a new paragraph.
    const leadIn = intro.some((line) => line.length);
    if (leadIn) {
      const className = [...((node.properties?.className as string[] | undefined) ?? []), "lead-in"];
      replacement.push({
        ...node,
        properties: { ...node.properties, className },
        children: intro.flatMap((line, i) => (i ? [{ type: "text", value: "\n" } as Text, ...line] : line)),
      });
    }
    replacement.push({
      type: "element",
      tagName: "ol",
      properties: { className: leadIn ? ["lettered", "continues"] : ["lettered"] },
      children: items.map((children) => ({ type: "element", tagName: "li", properties: {}, children }) as Element),
    });
    (parent as Parent).children.splice(index, 1, ...(replacement as never[]));
    return index + replacement.length;
  });
}

/* ----------------------------------------------------------------------- */
/* Pointers to other notes, in the margin                                   */
/* ----------------------------------------------------------------------- */

const POINTER = /^\s*(More in|More on|See also)\b/;

/** A light bulb, drawn in the margin note's colour. */
function bulbIcon(): Element {
  const path = (d: string): Element => ({ type: "element", tagName: "path", properties: { d }, children: [] });
  return {
    type: "element",
    tagName: "svg",
    properties: {
      className: ["pointer-icon"],
      viewBox: "0 0 24 24",
      ariaHidden: "true",
      fill: "none",
      stroke: "currentColor",
      strokeWidth: "1.6",
      strokeLinecap: "round",
      strokeLinejoin: "round",
    },
    children: [
      path("M9 18h6M10 21h4"),
      path("M12 3a6 6 0 0 0-3.6 10.8c.7.5 1.1 1.3 1.1 2.2V16h5v-.1c0-.9.4-1.7 1.1-2.2A6 6 0 0 0 12 3z"),
    ],
  };
}

/**
 * "More in the notes on [AI](…)." becomes a margin note with a bulb, placed
 * at the start of the paragraph before it (past any list, table or figure in
 * between) so the two sit side by side. With no paragraph before it, it
 * stays where it is.
 */
function marginPointers(tree: Root) {
  visit(tree, "element", (node: Element, index, parent) => {
    if (node.tagName !== "p" || index === undefined || !parent) return;
    const first = node.children[0];
    if (first?.type !== "text" || !POINTER.test(first.value)) return;
    const note: Element = {
      type: "element",
      tagName: "span",
      properties: { className: ["marginnote", "pointer"] },
      children: [bulbIcon(), { type: "element", tagName: "span", properties: {}, children: node.children }],
    };
    const siblings = (parent as Parent).children;
    // The paragraph it's about: the nearest one before it, reaching back past
    // a list, table or figure that belongs to that paragraph.
    let before = index - 1;
    while (before >= 0 && (isBlank(siblings[before] as RootContent) || (isElement(siblings[before] as RootContent) && ["ol", "ul", "table", "figure", "pre", "div"].includes((siblings[before] as Element).tagName)))) before--;
    const target = siblings[before];
    if (isElement(target as RootContent, "p")) {
      (target as Element).children.unshift(note);
      siblings.splice(index, 1);
      return index;
    }
    node.children = [note];
  });
}

/* ----------------------------------------------------------------------- */
/* Figures and tables                                                       */
/* ----------------------------------------------------------------------- */

/** A diagram, a sketch, or a paragraph holding only an image. */
function isFigureBody(node: Element): boolean {
  // Downloads have already turned diagrams and sketches into <figure class="live-block">.
  if (node.tagName === "figure" && classes(node).includes("live-block")) return true;
  if (node.tagName === "pre") {
    const code = node.children.find((child): child is Element => isElement(child, "code"));
    return Boolean(code && classes(code).some((c) => c === "language-mermaid" || c === "language-p5"));
  }
  if (node.tagName === "p") {
    const content = node.children.filter((child) => !isBlank(child));
    return content.length === 1 && isElement(content[0], "img");
  }
  return false;
}

/** If `node` is a paragraph starting "Figure:" (or "Table:"), its content without that word. */
function captionText(node: Element | undefined, word: "Figure" | "Table"): ElementContent[] | undefined {
  if (!node || node.tagName !== "p") return undefined;
  const first = node.children[0];
  if (first?.type !== "text") return undefined;
  const match = new RegExp(`^\\s*${word}:\\s*`).exec(first.value);
  if (!match) return undefined;
  const rest = first.value.slice(match[0].length);
  return [...(rest ? [{ type: "text", value: rest } as Text] : []), ...node.children.slice(1)];
}

function caption(word: string, n: number, content: ElementContent[], placement: "above" | "below"): Element {
  return {
    type: "element",
    tagName: "figcaption",
    properties: { className: [`caption-${placement}`] },
    children: [
      // The number sits in data-n, drawn by CSS (styles/prose.css), so a chapter's
      // deck can count figures and tables through all its sections instead.
      {
        type: "element",
        tagName: "span",
        properties: { className: ["caption-label"] },
        children: [
          { type: "text", value: `${word} ` },
          { type: "element", tagName: "span", properties: { className: ["caption-n"], dataN: String(n) }, children: [] },
          { type: "text", value: "." },
        ],
      },
      { type: "text", value: " " },
      ...content,
    ],
  };
}

function captionFigures(tree: Root) {
  let figures = 0;
  let tables = 0;
  visit(tree, (node) => {
    if (node.type !== "root" && node.type !== "element") return;
    const parent = node as Parent;
    if (isElement(parent as RootContent, "figure")) return;
    let items = elementsOf(parent);
    for (let i = 0; i < items.length; i++) {
      const { node: current, index } = items[i];
      const next = items[i + 1]?.node;
      const isFigure = isFigureBody(current);
      const figureCaption = isFigure ? captionText(next, "Figure") : undefined;
      const tableBefore = captionText(current, "Table") && isElement(next, "table") ? captionText(current, "Table") : undefined;
      const tableAfter = current.tagName === "table" ? captionText(next, "Table") : undefined;

      let figure: Element | undefined;
      let replaces = 2;
      if (isFigure) {
        // Every figure gets its number; a "Figure:" paragraph after it, its caption.
        figure = {
          type: "element",
          tagName: "figure",
          properties: { className: ["captioned"] },
          children: [current, caption("Figure", ++figures, figureCaption ?? [], "below")],
        };
        if (!figureCaption) replaces = 1;
      } else if (tableBefore || tableAfter) {
        const table = tableBefore ? next! : current;
        figure = {
          type: "element",
          tagName: "figure",
          properties: { className: ["captioned", "table-figure"] },
          children: [caption("Table", ++tables, (tableBefore ?? tableAfter)!, "above"), table],
        };
      }
      if (figure) {
        // Replace the body (and its caption paragraph, if any) with the one figure.
        const end = replaces === 2 ? items[i + 1].index : index;
        parent.children.splice(index, end - index + 1, figure as never);
        items = elementsOf(parent);
      }
    }
  });
}

/* ----------------------------------------------------------------------- */
/* Definitions, theorems, …                                                 */
/* ----------------------------------------------------------------------- */

const ENVIRONMENTS = ["Definition", "Theorem", "Lemma", "Proposition", "Corollary", "Example", "Remark", "Proof"];

function numberEnvironments(tree: Root) {
  const counts = new Map<string, number>();
  visit(tree, "element", (node: Element) => {
    if (node.tagName !== "blockquote") return;
    const first = elementsOf(node)[0]?.node;
    if (!first || first.tagName !== "p") return;
    const strong = first.children.find((child) => !isBlank(child));
    if (!isElement(strong, "strong")) return;
    const match = /^\s*([A-Z][a-z]+)(\.?)\s*$/.exec(textOf(strong));
    if (!match || !ENVIRONMENTS.includes(match[1])) return;

    const kind = match[1];
    const label = kind === "Proof" ? `${kind}${match[2]}` : `${kind} ${(counts.set(kind, (counts.get(kind) ?? 0) + 1), counts.get(kind))}${match[2]}`;
    const index = first.children.indexOf(strong);
    first.children[index] = {
      type: "element",
      tagName: "span",
      properties: { className: ["env-label"] },
      children: [{ type: "text", value: label }],
    };
    node.tagName = "div";
    node.properties = { ...node.properties, className: ["env", `env-${kind.toLowerCase()}`] };
  });
}

/* ----------------------------------------------------------------------- */
/* Citations and references                                                 */
/* ----------------------------------------------------------------------- */

const ENTRY = /^\s*\[@([\w:.-]+)\]\s*/;
const CITE = /\[@[\w:.-]+(?:\s*;\s*@[\w:.-]+)*\]/g;

/**
 * Number the entries of the list under a "References" heading, give each an
 * id to link to, and drop the [@key] that starts it. Returns key → number.
 */
// A reference's link (its first one, usually the title), by key, so a
// citation can open the paper itself.
// Its author and year ("Vaswani et al., 2017"), for a footnote that cites it.
type References = Map<string, number> & { links?: Map<string, string>; labels?: Map<string, string> };

/** Every link in an element: opened in a new tab. */
function openInNewTab(node: Element) {
  visit(node, "element", (child: Element) => {
    if (child.tagName !== "a" || typeof child.properties?.href !== "string" || child.properties.href.startsWith("#")) return;
    child.properties = { ...child.properties, target: "_blank", rel: ["noopener", "noreferrer"] };
  });
}

function firstLink(node: Element): string | undefined {
  let href: string | undefined;
  visit(node, "element", (child: Element) => {
    if (href === undefined && child.tagName === "a" && typeof child.properties?.href === "string" && !child.properties.href.startsWith("#")) href = child.properties.href;
  });
  return href;
}

function collectReferences(tree: Root): References {
  const numbers: References = new Map<string, number>();
  numbers.links = new Map<string, string>();
  numbers.labels = new Map<string, string>();
  visit(tree, (node) => {
    if (node.type !== "root" && node.type !== "element") return;
    const items = elementsOf(node as Parent);
    items.forEach(({ node: heading }, i) => {
      if (!/^h[2-4]$/.test(heading.tagName) || textOf(heading).trim().toLowerCase() !== "references") return;
      const list = items[i + 1]?.node;
      if (!list || (list.tagName !== "ul" && list.tagName !== "ol")) return;
      list.tagName = "ol";
      list.properties = { ...list.properties, className: ["references"] };
      for (const item of list.children) {
        if (!isElement(item, "li")) continue;
        // The [@key] may sit in the item itself or in its first paragraph.
        const holder = isElement(elementsOf(item)[0]?.node, "p") && item.children.findIndex((c) => !isBlank(c)) === elementsOf(item)[0].index ? elementsOf(item)[0].node : item;
        const first = holder.children.find((child) => !isBlank(child));
        if (first?.type !== "text") continue;
        const match = ENTRY.exec(first.value);
        if (!match) continue;
        first.value = first.value.slice(match[0].length);
        const n = numbers.size + 1;
        numbers.set(match[1], n);
        item.properties = { ...item.properties, id: `ref-${match[1]}`, dataN: String(n) };
        const link = firstLink(item);
        if (link) numbers.links!.set(match[1], link);
        // The authors are the text before the title (its first link).
        const full = textOf(item);
        let titleText = "";
        visit(item, "element", (child: Element) => {
          if (!titleText && child.tagName === "a") titleText = textOf(child);
        });
        const label = authorYear(titleText ? full.slice(0, full.indexOf(titleText)) : "", full);
        if (label) numbers.labels!.set(match[1], label);
        openInNewTab(item);
      }
    });
  });
  return numbers;
}

/**
 * Turn each [@key] in the text into a numbered link to its reference. In a
 * footnote it stays where it is; in the running text it becomes a footnote of
 * its own, "Author et al., year [n]", so citations always read the same and a
 * slide always shows the source in its footnotes.
 */
function linkCitations(tree: Root, numbers: References) {
  let made = 0;
  const cite = (keys: string[]): Element => {
    const shown = keys.map((key) => (numbers.has(key) ? String(numbers.get(key)) : "?")).join(", ");
    const target = keys.find((key) => numbers.has(key));
    // A reference with a link opens the paper in a new tab; else the list.
    const link = target ? numbers.links?.get(target) : undefined;
    const missing = keys.filter((key) => !numbers.has(key));
    return {
      type: "element",
      tagName: "a",
      properties: {
        className: ["citation"],
        href: link ?? (target ? `#ref-${target}` : undefined),
        ...(link ? { target: "_blank", rel: ["noopener", "noreferrer"] } : {}),
        title: missing.length ? `No reference for ${missing.join(", ")}` : undefined,
      },
      children: [{ type: "text", value: `[${shown}]` }],
    };
  };
  // The footnote a citation in the running text becomes: the same markup as
  // lib/sidenotes.ts makes, holding "Author et al., year [n]" per key.
  const footnote = (keys: string[]): ElementContent[] => {
    const id = `cite-${(made += 1)}`;
    const content: ElementContent[] = [];
    keys.forEach((key, i) => {
      if (i) content.push({ type: "text", value: "; " });
      content.push({ type: "text", value: `${numbers.labels?.get(key) ?? key} ` }, cite([key]));
    });
    content.push({ type: "text", value: "." });
    return [
      { type: "element", tagName: "label", properties: { className: ["sidenote-number"], htmlFor: [id] }, children: [] },
      { type: "element", tagName: "input", properties: { type: "checkbox", id, className: ["sidenote-toggle"] }, children: [] },
      { type: "element", tagName: "span", properties: { className: ["sidenote"] }, children: content },
    ];
  };
  const inNote = (ancestors: (Root | Element)[]) =>
    ancestors.some((node) => {
      if (node.type !== "element") return false;
      const classes = ([] as unknown[]).concat(node.properties?.className ?? []);
      return classes.includes("sidenote") || classes.includes("marginnote") || classes.includes("references");
    });
  const jobs: { node: Text; parent: Parent; note: boolean }[] = [];
  visitParents(tree, "text", (node: Text, ancestors) => {
    const parent = ancestors[ancestors.length - 1] as Parent | undefined;
    if (!parent || !node.value.includes("[@")) return;
    if (isElement(parent as RootContent, "code") || isElement(parent as RootContent, "pre") || isElement(parent as RootContent, "a")) return;
    jobs.push({ node, parent, note: inNote(ancestors as (Root | Element)[]) });
  });
  for (const { node, parent, note } of jobs) {
    const parts: ElementContent[] = [];
    let last = 0;
    for (const match of node.value.matchAll(CITE)) {
      const keys = [...match[0].matchAll(/@([\w:.-]+)/g)].map((m) => m[1]);
      let before = node.value.slice(last, match.index);
      // A footnote's number sits right after the word, before the punctuation.
      if (!note) before = before.replace(/\s+$/, "");
      parts.push({ type: "text", value: before });
      parts.push(...(note ? [cite(keys)] : footnote(keys)));
      last = match.index! + match[0].length;
    }
    if (!parts.length) continue;
    parts.push({ type: "text", value: node.value.slice(last) });
    const index = parent.children.indexOf(node as never);
    parent.children.splice(index, 1, ...(parts as never[]));
  }
}
