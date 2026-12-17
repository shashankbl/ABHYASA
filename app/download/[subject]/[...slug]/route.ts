import path from "node:path";
import { cacheLife } from "next/cache";
import { getNote, getSubject, notePaths } from "@/lib/content";
import { exportDocument } from "@/lib/export";

/**
 * GET /download/<subject>/<section>           → the document as one self-contained .html file
 *                                                (the notebook, if the section has no document)
 * GET /download/<subject>/<section>/notebook  → the section's notebook, the original .ipynb
 * GET /download/<subject>/<section>/notebook/<name> → its notebook <section>.<name>.ipynb
 *
 * Behind the passcode like everything else (see proxy.ts).
 */

export async function generateStaticParams() {
  return notePaths();
}

type Download = { body: string; filename: string; type: string };

async function buildDownload(subject: string, slug: string[]): Promise<Download | null> {
  "use cache";
  cacheLife("max");

  const note = getNote(subject, slug);
  const subjectInfo = getSubject(subject);
  if (!note || !subjectInfo) return null;

  // The file's own name: gradient-descent.ipynb, gradient-descent.momentum.ipynb, …
  const name = path.basename(note.file, path.extname(note.file));
  if (note.kind === "notebook") {
    return { body: note.raw, filename: `${name}.ipynb`, type: "application/x-ipynb+json" };
  }
  return {
    body: await exportDocument(note, subjectInfo),
    filename: `${name}.html`,
    type: "text/html; charset=utf-8",
  };
}

function contentDisposition(filename: string): string {
  const ascii = filename.replace(/[^\x20-\x7e]/g, "_").replace(/["\\]/g, "_");
  return `attachment; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(filename)}`;
}

export async function GET(_request: Request, ctx: RouteContext<"/download/[subject]/[...slug]">) {
  const { subject, slug } = await ctx.params;
  const download = await buildDownload(subject, slug);
  if (!download) return new Response("Not found", { status: 404 });

  return new Response(download.body, {
    headers: {
      "Content-Type": download.type,
      "Content-Disposition": contentDisposition(download.filename),
    },
  });
}
