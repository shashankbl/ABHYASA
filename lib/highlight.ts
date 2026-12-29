import "server-only";
import { createHighlighter, type Highlighter } from "shiki";
import type { Element, Root } from "hast";
import { visit } from "unist-util-visit";

/**
 * Syntax highlighting with Shiki, done once on the server at build time.
 * GitHub's light and dark themes, the colouring most engineers read fastest.
 * Both are written out as CSS variables (--shiki-light / --shiki-dark) and
 * styles/prose.css shows the one matching the page's theme; the block
 * background comes from there too.
 */

const THEMES = { light: "github-light", dark: "github-dark" } as const;
const THEME_OPTIONS = { themes: THEMES, defaultColor: false } as const;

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
  // Systems notes (Linux, networking, architecture): Dockerfiles, unit files
  // and configs, Makefiles, protobuf, and RISC-V and generic assembly.
  "dockerfile",
  "ini",
  "systemd",
  "make",
  "proto",
  "riscv",
  "asm",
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
  docker: "dockerfile",
  conf: "ini",
  makefile: "make",
  protobuf: "proto",
  "risc-v": "riscv",
  assembly: "asm",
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
    ...THEME_OPTIONS,
  });
}

/** Fenced code languages that are drawn (or, for ```agent prompts, set aside), not highlighted. */
export const LIVE_LANGUAGES = new Set(["mermaid", "p5", "agent"]);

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

      const resolved = resolveLanguage(lang, loaded);
      const highlighted = shiki.codeToHast(textOf(code).replace(/\n$/, ""), { lang: resolved, ...THEME_OPTIONS });
      const pre = highlighted.children[0];
      if (pre?.type !== "element") return;
      // Labels the block with its language (styles/prose.css shows it in the corner).
      if (resolved !== "text") pre.properties.dataLanguage = resolved;
      parent.children[index] = pre;
    });
  };
}
