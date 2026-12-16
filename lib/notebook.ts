/** The parts of the Jupyter nbformat 4 schema that ABHYASA reads. */

export type MultilineString = string | string[];
export type MimeBundle = Record<string, MultilineString | object>;

export type StreamOutput = { output_type: "stream"; name: "stdout" | "stderr"; text: MultilineString };
export type DataOutput = {
  output_type: "execute_result" | "display_data";
  data: MimeBundle;
  execution_count?: number | null;
};
export type ErrorOutput = { output_type: "error"; ename: string; evalue: string; traceback: string[] };
export type Output = StreamOutput | DataOutput | ErrorOutput;

export type MarkdownCell = {
  cell_type: "markdown";
  source: MultilineString;
  attachments?: Record<string, MimeBundle>;
};
export type CodeCell = {
  cell_type: "code";
  source: MultilineString;
  execution_count: number | null;
  outputs: Output[];
};
export type RawCell = { cell_type: "raw"; source: MultilineString };
export type Cell = MarkdownCell | CodeCell | RawCell;

export type Notebook = {
  nbformat: number;
  nbformat_minor?: number;
  metadata?: {
    kernelspec?: { language?: string; display_name?: string; name?: string };
    language_info?: { name?: string };
    [key: string]: unknown;
  };
  cells: Cell[];
};

export function notebookLanguage(notebook: Notebook): string {
  return (
    notebook.metadata?.language_info?.name ?? notebook.metadata?.kernelspec?.language ?? "python"
  );
}

/**
 * Jupyter treats `$$ … $$` as display math wherever it appears, even with text
 * on the same line as the delimiters; remark-math wants `$$` on lines of their
 * own. Put them there, leaving fenced code alone.
 */
export function jupyterDisplayMath(source: string): string {
  return source
    .split(/(^```[\s\S]*?^```)/m)
    .map((part, i) =>
      i % 2 === 1 ? part : part.replace(/\$\$([\s\S]+?)\$\$/g, (_, math: string) => `\n$$\n${math.trim()}\n$$\n`),
    )
    .join("");
}
