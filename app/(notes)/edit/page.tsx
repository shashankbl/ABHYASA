import type { Metadata } from "next";
import { Suspense } from "react";
import { MermaidDiagram } from "@/components/mermaid-diagram";
import { NoteEditor } from "@/components/note-editor";
import { P5Sketch } from "@/components/p5-sketch";
import { PageFrame } from "@/components/page-frame";

export const metadata: Metadata = { title: "Edit" };

/*
 * The preview (previewNote in ./actions.ts) returns server-rendered MDX that
 * uses these client components. Importing them here puts them in this route's
 * client manifest; without it React can't find them when the preview arrives.
 */
void [MermaidDiagram, P5Sketch];

/**
 * The editor. The shell is static; the editor itself reads the query string
 * and talks to the server actions in ./actions.ts, which save to GitHub.
 */
export default function EditPage() {
  return (
    <PageFrame crumbs={[{ label: "Notes", href: "/" }, { label: "Edit" }]}>
      <Suspense fallback={<p className="empty">Opening the editor…</p>}>
        <NoteEditor />
      </Suspense>
    </PageFrame>
  );
}
