import "server-only";
import { isValidElement, type ComponentProps, type ReactElement, type ReactNode } from "react";
import { compileMDX } from "next-mdx-remote/rsc";
import { MermaidDiagram } from "@/components/mermaid-diagram";
import { P5Sketch } from "@/components/p5-sketch";
import type { ReferenceEntry } from "./academic";
import { rehypePluginsFor, remarkPlugins } from "./markdown-plugins";

/**
 * Renders a note on the site:
 *
 *   GitHub-flavoured Markdown + $math$ (KaTeX) + highlighted code (Shiki)
 *   + ```mermaid and ```p5 fences, which become live client components;
 *   + ```agent fences: instructions for an AI code editor (see CLAUDE.md),
 *     shown only in edit mode and left out of downloads.
 *
 * Downloads use the same plugins without React; see lib/export.ts.
 */

type CodeProps = { className?: string; children?: ReactNode };

/** Pull ("mermaid", source) out of <pre><code class="language-mermaid">…</code></pre>. */
function liveFence(children: ReactNode): { lang: "mermaid" | "p5" | "agent"; source: string } | undefined {
  if (!isValidElement(children)) return undefined;
  const { className, children: text } = (children as ReactElement<CodeProps>).props;
  const lang = className?.match(/language-(mermaid|p5|agent)\b/)?.[1] as "mermaid" | "p5" | "agent" | undefined;
  if (!lang) return undefined;
  const source = Array.isArray(text) ? text.join("") : String(text ?? "");
  return { lang, source: source.replace(/\n$/, "") };
}

const components = {
  pre(props: ComponentProps<"pre">) {
    const fence = liveFence(props.children);
    if (fence?.lang === "mermaid") return <MermaidDiagram chart={fence.source} />;
    if (fence?.lang === "p5") return <P5Sketch code={fence.source} />;
    if (fence?.lang === "agent") {
      // A prompt for an AI code editor, not for readers: visible in edit mode only.
      return (
        <aside className="agent-prompt edit-only" aria-label="Prompt for an AI code editor">
          <span className="agent-prompt-label">AI prompt</span>
          <pre>{fence.source}</pre>
        </aside>
      );
    }
    return <pre {...props} />;
  },
  table(props: ComponentProps<"table">) {
    return (
      <div className="table-scroll">
        <table {...props} />
      </div>
    );
  },
};

export async function renderMarkdown(source: string, format: "mdx" | "md" = "mdx", references?: ReferenceEntry[]): Promise<ReactElement> {
  const { content } = await compileMDX({
    source,
    components,
    options: {
      parseFrontmatter: false,
      // Notes are your own, so allow {expressions} in MDX. next-mdx-remote
      // still blocks eval, Function, process and require on the server.
      blockJS: false,
      mdxOptions: {
        format,
        remarkPlugins,
        rehypePlugins: rehypePluginsFor(references),
      },
    },
  });
  return content;
}
