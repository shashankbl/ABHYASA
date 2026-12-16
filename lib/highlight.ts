import "server-only";
import { createHighlighter, type Highlighter } from "shiki";
import type { Element, Root } from "hast";
import { visit } from "unist-util-visit";

/**
 * Syntax highlighting with Shiki, done once on the server at build time.
 * Both a light and a dark theme are emitted; CSS picks one (see globals.css).
 */

const THEMES = { light: "github-light", dark: "github-dark" } as const;

const LANGUAGES = [
  "python",
  "javascript",
  "typescript",
  "tsx",
  "jsx",
  "json",
  "bash",
  "shell",
  "sql",
  "yaml",
  "toml",
  "markdown",
  "html",
  "css",
  "c",
  "cpp",
  "rust",
  "go",
  "java",
  "r",
  "julia",
  "latex",
  "diff",
  "verilog",
] as const;

const ALIASES: Record<string, string> = {
  py: "python",
  ipython: "python",
  ipython3: "python",
  python3: "python",
  js: "javascript",
  ts: "typescript",
  sh: "bash",
  zsh: "bash",
  console: "shell",
  yml: "yaml",
  md: "markdown",
  "c++": "cpp",
  rs: "rust",
  tex: "latex",
  cuda: "cpp",
  cu: "cpp",
};

let highlighter: Promise<Highlighter> | undefined;

function getHighlighter(): Promise<Highlighter> {
  highlighter ??= createHighlighter({ themes: Object.values(THEMES), langs: [...LANGUAGES] });
  return highlighter;
}

function resolveLanguage(lang: string | undefined, loaded: string[]): string {
  const name = (lang ?? "").toLowerCase();
  const resolved = ALIASES[name] ?? name;
  return loaded.includes(resolved) ? resolved : "text";
}

/** Highlight a code string to an HTML string (used for notebook cells). */
export async function highlightToHtml(code: string, lang: string | undefined): Promise<string> {
  const shiki = await getHighlighter();
  return shiki.codeToHtml(code.replace(/\n$/, ""), {
    lang: resolveLanguage(lang, shiki.getLoadedLanguages()),
    themes: THEMES,
    defaultColor: false,
  });
}

/** Fenced code languages that are drawn, not highlighted. */
export const LIVE_LANGUAGES = new Set(["mermaid", "p5"]);

function codeLanguage(code: Element): string | undefined {
  const classes = code.properties?.className;
  const list = Array.isArray(classes) ? classes : [];
  const match = list.map(String).find((c) => c.startsWith("language-"));
  return match?.slice("language-".length);
}

function textOf(node: Element): string {
  let text = "";
  visit(node, "text", (child: { value: string }) => {
    text += child.value;
  });
  return text;
}

/**
 * Rehype plugin: replace every <pre><code class="language-x"> with Shiki's
 * highlighted tree. Mermaid and p5 blocks are left alone so the page can
 * render them live.
 */
export function rehypeShiki() {
  return async (tree: Root) => {
    const shiki = await getHighlighter();
    const loaded = shiki.getLoadedLanguages();

    visit(tree, "element", (node: Element, index, parent) => {
      if (node.tagName !== "pre" || index === undefined || !parent) return;
      const code = node.children.find(
        (child): child is Element => child.type === "element" && child.tagName === "code",
      );
      if (!code) return;
      const lang = codeLanguage(code);
      if (lang && LIVE_LANGUAGES.has(lang)) return;

      const highlighted = shiki.codeToHast(textOf(code).replace(/\n$/, ""), {
        lang: resolveLanguage(lang, loaded),
        themes: THEMES,
        defaultColor: false,
      });
      const pre = highlighted.children[0];
      if (pre?.type === "element") parent.children[index] = pre;
    });
  };
}
