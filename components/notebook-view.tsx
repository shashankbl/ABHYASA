import "server-only";
import { joinSource, LEADING_HEADING } from "@/lib/content";
import { highlightToHtml } from "@/lib/highlight";
import { renderMarkdown } from "@/lib/mdx";
import {
  notebookLanguage,
  type Cell,
  type CodeCell,
  type MarkdownCell,
  type MimeBundle,
  type Notebook,
  type Output,
} from "@/lib/notebook";

/**
 * Shows a saved notebook as a page: Markdown cells rendered, code highlighted,
 * and outputs (text, tables, images, errors) as they were when it was saved.
 * Nothing is executed.
 */

// Richest first: a matplotlib figure carries image/png *and* text/plain.
const MIME_ORDER = [
  "image/svg+xml",
  "image/png",
  "image/jpeg",
  "image/gif",
  "text/html",
  "text/markdown",
  "text/latex",
  "text/plain",
] as const;

const ANSI = /\u001b\[[0-9;]*[A-Za-z]/g;

function text(value: unknown): string {
  if (Array.isArray(value)) return value.join("");
  return typeof value === "string" ? value : JSON.stringify(value, null, 2);
}

/** Markdown cells can embed pasted images as `attachment:name.png`. */
function inlineAttachments(cell: MarkdownCell, source: string): string {
  if (!cell.attachments) return source;
  return source.replace(/attachment:([^\s)"']+)/g, (match, name: string) => {
    const bundle = cell.attachments?.[decodeURIComponent(name)];
    const mime = bundle && Object.keys(bundle).find((key) => key.startsWith("image/"));
    return mime ? `data:${mime};base64,${text(bundle[mime]).replace(/\s/g, "")}` : match;
  });
}

/**
 * Jupyter treats `$$ … $$` as display math wherever it appears, even with text
 * on the same line as the delimiters; remark-math wants `$$` on lines of their
 * own. Put them there, leaving fenced code alone.
 */
function jupyterDisplayMath(source: string): string {
  return source
    .split(/(^```[\s\S]*?^```)/m)
    .map((part, i) =>
      i % 2 === 1 ? part : part.replace(/\$\$([\s\S]+?)\$\$/g, (_, math: string) => `\n$$\n${math.trim()}\n$$\n`),
    )
    .join("");
}

async function MarkdownCellView({ cell, dropHeading }: { cell: MarkdownCell; dropHeading?: string }) {
  let source = jupyterDisplayMath(inlineAttachments(cell, joinSource(cell.source)));
  const leading = dropHeading ? LEADING_HEADING.exec(source) : null;
  if (leading && leading[1].trim() === dropHeading) source = source.slice(leading[0].length);
  if (!source.trim()) return null;
  return <div className="nb-markdown">{await renderMarkdown(source, "md")}</div>;
}

async function DataView({ data }: { data: MimeBundle }) {
  const mime = MIME_ORDER.find((type) => type in data);
  if (!mime) return null;
  const value = text(data[mime]);

  switch (mime) {
    case "image/svg+xml":
      return (
        // eslint-disable-next-line @next/next/no-img-element
        <img className="nb-image" alt="" src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(value)}`} />
      );
    case "image/png":
    case "image/jpeg":
    case "image/gif":
      return (
        // eslint-disable-next-line @next/next/no-img-element
        <img className="nb-image" alt="" src={`data:${mime};base64,${value.replace(/\s/g, "")}`} />
      );
    case "text/html":
      // Your own saved output (pandas tables and the like). Scripts in it don't run.
      return <div className="nb-html table-scroll" dangerouslySetInnerHTML={{ __html: value }} />;
    case "text/markdown":
    case "text/latex":
      return <div className="nb-markdown">{await renderMarkdown(jupyterDisplayMath(value), "md")}</div>;
    default:
      return <pre className="nb-text">{value.replace(ANSI, "")}</pre>;
  }
}

function OutputView({ output }: { output: Output }) {
  switch (output.output_type) {
    case "stream":
      return <pre className={`nb-text nb-${output.name}`}>{text(output.text).replace(ANSI, "")}</pre>;
    case "error":
      return (
        <pre className="nb-text nb-error">
          {output.traceback.join("\n").replace(ANSI, "") || `${output.ename}: ${output.evalue}`}
        </pre>
      );
    default:
      return <DataView data={output.data} />;
  }
}

async function CodeCellView({ cell, language }: { cell: CodeCell; language: string }) {
  const source = joinSource(cell.source);
  const prompt = cell.execution_count ?? " ";
  return (
    <div className="nb-code">
      {source.trim() && (
        <div className="nb-input">
          <span className="nb-prompt" aria-hidden>
            [{prompt}]
          </span>
          <div className="nb-source" dangerouslySetInnerHTML={{ __html: await highlightToHtml(source, language) }} />
        </div>
      )}
      {cell.outputs?.length > 0 && (
        <div className="nb-outputs">
          {cell.outputs.map((output, i) => (
            <OutputView key={i} output={output} />
          ))}
        </div>
      )}
    </div>
  );
}

function CellView({ cell, language, dropHeading }: { cell: Cell; language: string; dropHeading?: string }) {
  if (cell.cell_type === "markdown") return <MarkdownCellView cell={cell} dropHeading={dropHeading} />;
  if (cell.cell_type === "code") return <CodeCellView cell={cell} language={language} />;
  return null; // raw cells are for nbconvert, not for reading
}

export function NotebookView({ notebook, title }: { notebook: Notebook; title: string }) {
  const language = notebookLanguage(notebook);
  const firstMarkdown = notebook.cells.findIndex((cell) => cell.cell_type === "markdown");
  return (
    <div className="notebook">
      {notebook.cells.map((cell, i) => (
        // The page header already shows the title; don't repeat a "# Title" that opens the notebook.
        <CellView key={i} cell={cell} language={language} dropHeading={i === firstMarkdown ? title : undefined} />
      ))}
    </div>
  );
}
