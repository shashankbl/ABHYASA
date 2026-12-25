import type { Metadata } from "next";
import { Suspense } from "react";
import { MermaidDiagram } from "@/components/mermaid-diagram";
import { EditCrumbs, type CrumbPlaces } from "@/components/edit-crumbs";
import { NoteEditor } from "@/components/note-editor";
import { P5Sketch } from "@/components/p5-sketch";
import { PageFrame } from "@/components/page-frame";
import { chapterHref, listChapters, listGroups, listSubjects, sectionDeckHref, SLIDES_SUFFIX, subjectRepoPath } from "@/lib/content";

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
/** Each subject's chapters, keyed by the subject's folder (content/[group/]subject), for the editor's chapter menu. */
function chapterChoices(): Record<string, { slug: string; title: string }[]> {
  return Object.fromEntries(
    listSubjects().map(({ slug }) => [
      subjectRepoPath(slug),
      listChapters(slug).flatMap((chapter) => (chapter.slug ? [{ slug: chapter.slug, title: chapter.title ?? chapter.slug }] : [])),
    ]),
  );
}

/**
 * Every collection, subject, chapter and section by its place in the repository
 * (no extension, no `.slides`), with its title and address, for the editor's
 * address bar (components/edit-crumbs.tsx).
 */
function crumbPlaces(): CrumbPlaces {
  const places: CrumbPlaces = {};
  for (const group of listGroups()) places[`content/${group.slug}`] = { label: group.title, href: group.href };
  for (const subject of listSubjects()) {
    const root = subjectRepoPath(subject.slug);
    places[root] = { label: subject.title, href: subject.href };
    for (const chapter of listChapters(subject.slug)) {
      if (chapter.slug) places[`${root}/${chapter.slug}`] = { label: chapter.title ?? chapter.slug, href: chapterHref(subject.slug, chapter.slug) };
      for (const section of chapter.sections) {
        for (const note of [section.doc, ...section.notebooks]) {
          if (!note) continue;
          const key = note.repoPath.replace(/\.(mdx|md|ipynb)$/, "").replace(new RegExp(`\\${SLIDES_SUFFIX}$`), "");
          // A section is read in its chapter's deck (it has no page of its own); a notebook on its page.
          const href = note.kind === "doc" && chapter.slug ? sectionDeckHref(subject.slug, chapter, section) : note.href;
          places[key] ??= { label: section.title, href };
        }
      }
    }
  }
  return places;
}

const EDIT_CRUMBS = [{ label: "Notes", href: "/" }, { label: "Edit" }];

export default function EditPage() {
  return (
    <PageFrame
      crumbs={EDIT_CRUMBS}
      trail={
        <Suspense fallback={<ol><li>Notes</li><li aria-current="page">Edit</li></ol>}>
          <EditCrumbs places={crumbPlaces()} />
        </Suspense>
      }
    >
      <Suspense fallback={<p className="empty">Opening the editor…</p>}>
        <NoteEditor chapters={chapterChoices()} />
      </Suspense>
    </PageFrame>
  );
}
