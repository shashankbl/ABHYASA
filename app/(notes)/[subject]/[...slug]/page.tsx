import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { ChapterDeck } from "@/components/chapter-deck";
import { getDeckHeadings, getHeadings, Marginalia, NoteBody } from "@/components/note-parts";
import { PageFrame } from "@/components/page-frame";
import { SideMenu } from "@/components/side-menu";
import {
  chapterHref,
  chapterPaths,
  editHrefs,
  getChapter,
  getNote,
  getSection,
  getSubject,
  humanize,
  listChapters,
  notePaths,
  sectionDeckHref,
  slideCrumbs,
} from "@/lib/content";
import { editingEnabled } from "@/lib/editor";

export async function generateStaticParams() {
  // Every section's page, and every chapter's deck (/<subject>/<chapter>).
  return [...notePaths(), ...chapterPaths()];
}

export async function generateMetadata({ params }: PageProps<"/[subject]/[...slug]">): Promise<Metadata> {
  const { subject, slug } = await params;
  const note = getNote(subject, slug);
  if (note) return { title: note.title, description: note.description, authors: [{ name: note.author }] };
  const chapter = slug.length === 1 ? getChapter(subject, slug[0]) : undefined;
  return chapter ? { title: chapter.title ?? humanize(chapter.slug!) } : {};
}

export default async function NotePage({ params }: PageProps<"/[subject]/[...slug]">) {
  const { subject, slug } = await params;
  const note = getNote(subject, slug);
  const subjectInfo = getSubject(subject);
  if (!note && subjectInfo && slug.length === 1) {
    const deck = getChapter(subject, slug[0]);
    if (deck) return <ChapterPage subject={subjectInfo.slug} chapterSlug={deck.slug!} />;
  }
  const section = note && getSection(note.subject, note.slug);
  if (!note || !subjectInfo || !section) notFound();

  const chapter = listChapters(note.subject).find((c) => c.slug && c.slug === note.topic[0]);
  // At …/section/notebook[/<name>] (rather than a notebook-only section's own address).
  const viewingNotebookPage = slug.length > section.slug.length;
  // A section has no page of its own: its document is read in its chapter's
  // deck, so its address opens the deck at its divider slide. (Notebooks, and
  // documents outside any chapter, keep their pages.)
  if (note.kind === "doc" && !viewingNotebookPage && chapter?.slug) redirect(sectionDeckHref(note.subject, chapter, section));
  const crumbs = [
    { label: "Notes", href: "/" },
    ...(subjectInfo.group ? [{ label: subjectInfo.group.title, href: subjectInfo.group.href }] : []),
    { label: subjectInfo.title, href: subjectInfo.href },
    ...(chapter ? [{ label: chapter.title ?? humanize(chapter.slug!), href: chapterHref(note.subject, chapter.slug!) }] : []),
    ...note.topic.slice(1).map((part) => ({ label: humanize(part) })),
    { label: section.title, href: chapter ? sectionDeckHref(note.subject, chapter, section) : section.href },
    ...(viewingNotebookPage ? [{ label: note.variant ? note.title : "Notebook" }] : []),
  ];

  return (
    <PageFrame
      crumbs={crumbs}
      menu={
        <SideMenu subject={note.subject} currentHref={section.href} headings={await getHeadings(note.subject, slug)} present={note.kind === "doc"} />
      }
    >
      <article
        className="with-margin note"
        data-slide-crumbs={slideCrumbs(note.subject, chapter, { href: section.href, title: note.title })}
        // Documents are slides; a notebook reads as a notebook.
        data-slides={note.kind === "doc" ? "" : undefined}
        data-edit-targets={note.kind === "doc" && editingEnabled() ? JSON.stringify(editHrefs(note)) : undefined}
      >
        <header className="note-header">
          <Marginalia note={note} section={section} />
          <h1>{note.title}</h1>
          <p className="byline">
            by <span className="author">{note.author}</span>
          </p>
          {note.description && (
            <p className="note-description">
              <span className="abstract-label">Abstract.</span>
              {note.description}
            </p>
          )}
        </header>
        {/* The URL path, not the section's: …/notebook must render the notebook. */}
        <NoteBody subject={note.subject} slug={slug} />
      </article>
    </PageFrame>
  );
}


/** A chapter's deck: its introduction and all its sections, as one set of slides. */
async function ChapterPage({ subject, chapterSlug }: { subject: string; chapterSlug: string }) {
  const info = getSubject(subject)!;
  const chapter = getChapter(subject, chapterSlug)!;
  const crumbs = [
    { label: "Notes", href: "/" },
    ...(info.group ? [{ label: info.group.title, href: info.group.href }] : []),
    { label: info.title, href: info.href },
    { label: chapter.title ?? humanize(chapterSlug) },
  ];
  return (
    <PageFrame crumbs={crumbs} menu={<SideMenu subject={subject} currentChapter={chapterSlug} deck={await getDeckHeadings(subject, chapterSlug)} present />}>
      <ChapterDeck subject={subject} chapter={chapter} notesCover />
    </PageFrame>
  );
}
