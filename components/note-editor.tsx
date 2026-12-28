"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { type ReactElement, useCallback, useEffect, useRef, useState, useTransition } from "react";
import {
  createChapter,
  editorState,
  type EditorState,
  loadNote,
  previewNote,
  saveNote,
  unlockEditor,
} from "@/app/(notes)/edit/actions";
import { setEditorExit } from "@/lib/edit-mode";
import { footnoteDefinitions, type SourceRange, sourceSlides } from "@/lib/slide-source";

/** "Attention, in brief!" → "attention-in-brief" */
function slugify(text: string): string {
  return text
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function today(): string {
  return new Date().toISOString().slice(0, 10);
}

function template(title: string): string {
  return `---
title:${title ? ` ${title}` : ""}
description:
date: ${today()}
tags: []
---

## Introduction

Write here. Footnotes[^1] become sidenotes; $math$ and fenced \`\`\`mermaid and \`\`\`p5 blocks work as on the site.

[^1]: Like this one.
`;
}

const INTRO_TEMPLATE = `This chapter's introduction: what it covers, why it matters, and how its sections fit together. It isn't a numbered section; it appears under the chapter's heading on the subject page.

Footnotes[^1] become sidenotes; $math$ and fenced \`\`\`mermaid and \`\`\`p5 blocks work as in notes.

[^1]: Like this one.
`;

// A slide added inside a single file (a note or a chapter's introduction).
const NEW_SLIDE = `## New slide

Write here.
`;

// A new slide in a `.slides` folder: one heading and its text, no frontmatter.
const SLIDE_TEMPLATE = `## New slide

Write here. Footnotes[^1] become sidenotes; $math$ and fenced \`\`\`mermaid and \`\`\`p5 blocks work as in notes.

[^1]: Like this one.
`;

/** A slide's first "## Heading" (or "### Heading"). */
function slideHeading(source: string): string | undefined {
  return /^#{2,3}\s+(.+?)\s*$/m.exec(source)?.[1];
}

function titleOf(source: string): string | undefined {
  // On the title's own line only: an empty "title:" mustn't read the next line.
  const title = /^---\r?\n[\s\S]*?^title:[ \t]*(.*?)[ \t]*\r?$/m.exec(source)?.[1]?.replace(/^"(.*)"$|^'(.*)'$/, "$1$2");
  return title || undefined;
}

/** The note with its frontmatter title set to `title` (quoted when YAML needs it). */
function withTitle(source: string, title: string): string {
  const value = /^[^"'#&*!|>%@`{}[\],?:-][^:#]*$/.test(title) && title.trim() === title ? title : JSON.stringify(title);
  const line = title ? `title: ${value}` : "title:";
  if (/^---\r?\n[\s\S]*?^title:.*$/m.test(source)) return source.replace(/^(---\r?\n[\s\S]*?)^title:.*$/m, (_, head) => `${head}${line}`);
  return /^---\r?\n/.test(source) ? source.replace(/^---\r?\n/, (open) => `${open}${line}\n`) : `---\n${line}\n---\n\n${source}`;
}

type Status = { kind: "info" | "error" | "saved"; text: string; href?: string } | undefined;

/** Ask for the editor passcode, when the deployment sets one. */
function Unlock({ onUnlocked }: { onUnlocked: () => void }) {
  const [passcode, setPasscode] = useState("");
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();
  return (
    <form
      className="editor-unlock"
      onSubmit={(event) => {
        event.preventDefault();
        startTransition(async () => {
          const result = await unlockEditor(passcode);
          if (result.ok) onUnlocked();
          else setError(result.message);
        });
      }}
    >
      <label htmlFor="editor-passcode">Editor passcode</label>
      <input
        id="editor-passcode"
        type="password"
        autoComplete="current-password"
        value={passcode}
        onChange={(event) => setPasscode(event.target.value)}
        autoFocus
      />
      <button type="submit" disabled={pending || !passcode}>
        Unlock editing
      </button>
      {error && <p className="editor-status error">{error}</p>}
    </form>
  );
}

/**
 * Edit a document's source with a live preview, and save it to GitHub.
 *
 *   /edit?path=content/<subject>/<chapter>/<section>.mdx   edit that note
 *   /edit?path=…&slide=N                                    edit only its slide N (from 0)
 *   /edit?new=content/<subject>/<chapter>                    a new section in that chapter
 *   /edit?new=content/<subject>&chapter=1                    a new section in a new chapter
 */
export function NoteEditor({ chapters = {} }: { chapters?: Record<string, { slug: string; title: string }[]> }) {
  const params = useSearchParams();
  const router = useRouter();
  const editPath = params.get("path") ?? undefined;
  const requestedDir = params.get("new") ?? undefined;
  // ?new=<folder>.slides&prefix=02a: a new slide file, named to sort after slide 02.
  const prefixParam = params.get("prefix");
  const slidePrefix = requestedDir?.endsWith(".slides") && prefixParam && /^[0-9]+[a-z]*$/.test(prefixParam) ? prefixParam : undefined;
  // content/[<group>/]<subject>[/<chapter>]: the subject's folder (a key of
  // `chapters`), and the chapter to start in.
  const newSubject =
    (requestedDir &&
      Object.keys(chapters).find((dir) => requestedDir === dir || requestedDir.startsWith(`${dir}/`))) ??
    requestedDir ??
    "";
  const startChapter = requestedDir && newSubject && requestedDir !== newSubject ? requestedDir.slice(newSubject.length + 1) : undefined;
  const [pickedChapter, setPickedChapter] = useState<string | undefined>(undefined);
  const chapterChoice = pickedChapter ?? startChapter ?? "";
  const newDir = slidePrefix ? requestedDir : requestedDir && `${newSubject}${chapterChoice ? `/${chapterChoice}` : ""}`;
  const askChapter = params.get("chapter") === "1";
  // ?path=…&create=1: start that file if it doesn't exist yet (a chapter's introduction).
  const createMissing = params.get("create") === "1";
  // ?slide=N: edit one slide's part of the file (lib/slide-source.ts), not the whole file.
  const slideParam = params.get("slide");
  const startSlide = slideParam !== null && /^\d+$/.test(slideParam) ? Number(slideParam) : undefined;
  // ?path=…&insert=N: add a new slide after the file's slide N (a single file:
  // a note or a chapter's introduction) and edit it.
  const insertParam = params.get("insert");
  const insertAfter = insertParam !== null && /^\d+$/.test(insertParam) ? Number(insertParam) : undefined;
  // Read once: moving between slides changes the address, which mustn't reload the file.
  const openAt = useRef(insertAfter !== undefined ? insertAfter + 1 : startSlide);
  const insertAt = useRef(insertAfter);
  // ?title=…: the title a cover shows, to start a missing _subject.yml/_chapter.yml from.
  const coverTitle = useRef(params.get("title") ?? "");

  const [state, setState] = useState<EditorState>();
  const [path, setPath] = useState<string | undefined>(editPath);
  const [sha, setSha] = useState<string>();
  const [source, setSource] = useState<string>(slidePrefix ? SLIDE_TEMPLATE : newDir ? template("") : "");
  const [saved, setSaved] = useState<string>(slidePrefix ? SLIDE_TEMPLATE : newDir ? template("") : "");
  const [loaded, setLoaded] = useState(!editPath);
  const [chapter, setChapter] = useState("");
  const [status, setStatus] = useState<Status>();
  const [preview, setPreview] = useState<{ title?: string; body?: ReactElement; error?: string }>();
  const [saving, startSaving] = useTransition();
  const previewTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  // After creating a note the address changes to ?path=…; that note is already loaded.
  const justCreated = useRef<string>(undefined);
  const textarea = useRef<HTMLTextAreaElement>(null);
  // Slide editing: which slide, and where its text is in `source` (kept as the text grows or shrinks).
  const [slide, setSlide] = useState<number | undefined>(startSlide);
  const [range, setRange] = useState<SourceRange>();
  const slidesOf = (text: string, file?: string) => sourceSlides(text, !/\/_intro\.mdx?$/.test(file ?? ""));
  const shown = range ? source.slice(range.start, range.end) : source;
  const setShown = (text: string) => {
    if (!range) return setSource(text);
    setSource(source.slice(0, range.start) + text + source.slice(range.end));
    setRange({ start: range.start, end: range.start + text.length });
  };
  const goToSlide = (next: number | undefined) => {
    let at: number | undefined;
    if (next === undefined) {
      setRange(undefined);
    } else {
      const all = slidesOf(source, path);
      at = Math.max(0, Math.min(all.length - 1, next));
      setRange(all[at]);
    }
    setSlide(at);
    openAt.current = at;
    if (path) {
      const query = `/edit?path=${encodeURIComponent(path)}${at === undefined ? "" : `&slide=${at}`}`;
      window.history.replaceState(window.history.state, "", query);
    }
  };
  const slideCount = slide !== undefined ? slidesOf(source, path).length : 0;

  // Presenter notes for the slide the cursor is in: a ```notes block right
  // under its heading (or, on a note's first slide, the section's divider,
  // right after the frontmatter), its placeholder selected. A slide that has
  // notes already gets its notes selected instead.
  const insertNotes = () => {
    const el = textarea.current;
    if (!el) return;
    const offset = range?.start ?? 0;
    const cursor = offset + (el.selectionStart ?? 0);
    const parts = slidesOf(source, path);
    const part = parts.find((p) => cursor >= p.start && cursor <= p.end) ?? parts[parts.length - 1] ?? { start: 0, end: source.length };
    const text = source.slice(part.start, part.end);
    const select = (start: number, end: number) =>
      requestAnimationFrame(() => {
        el.focus();
        el.setSelectionRange(start - offset, end - offset);
        // Bring the notes into view (a textarea doesn't scroll to a selection by itself).
        const line = el.value.slice(0, start - offset).split("\n").length - 1;
        const height = parseFloat(getComputedStyle(el).lineHeight) || 20;
        el.scrollTop = Math.max(0, line * height - el.clientHeight / 3);
      });
    const existing = /^```notes[^\n]*\n([\s\S]*?)^```/m.exec(text);
    if (existing) {
      const start = part.start + existing.index + existing[0].indexOf("\n") + 1;
      select(start, start + existing[1].replace(/\n$/, "").length);
      setStatus({ kind: "info", text: "This slide has presenter notes already: they're selected." });
      return;
    }
    // After the heading line; else after the frontmatter; else at the slide's top.
    const heading = /^#{2,3}[ \t].*$/m.exec(text);
    const frontmatter = /^---\r?\n[\s\S]*?\r?\n---[ \t]*$/m.exec(text);
    const after = heading ? heading.index + heading[0].length : frontmatter && frontmatter.index === 0 ? frontmatter[0].length : 0;
    const at = part.start + after;
    const placeholder = "What to say on this slide, what to point at, and how to lead into the next one.";
    const block = `${after > 0 ? "\n\n" : ""}\`\`\`notes\n${placeholder}\n\`\`\`${after > 0 ? "" : "\n\n"}`;
    el.focus();
    setSource(source.slice(0, at) + block + source.slice(at));
    if (range) setRange({ start: range.start, end: range.end + block.length });
    const start = at + block.indexOf(placeholder);
    select(start, start + placeholder.length);
    setStatus({ kind: "info", text: "Presenter notes added to this slide: write them over the placeholder, then Save. Press P while presenting to see them." });
  };

  // Put a ```agent block at the cursor, on lines of its own, and select its placeholder.
  const insertPrompt = () => {
    const el = textarea.current;
    if (!el) return;
    const at = el.selectionStart ?? shown.length;
    const before = shown.slice(0, at);
    const lead = before === "" || before.endsWith("\n\n") ? "" : before.endsWith("\n") ? "\n" : "\n\n";
    const placeholder = "Describe what to add here: a code snippet, a p5 sketch, a Mermaid diagram…";
    const block = `${lead}\`\`\`agent\n${placeholder}\n\`\`\`\n\n`;
    // Keep focus in the text, so typing replaces the placeholder (not the button).
    el.focus();
    setShown(before + block + shown.slice(at));
    requestAnimationFrame(() => {
      const start = at + lead.length + "```agent\n".length;
      el.focus();
      el.setSelectionRange(start, start + placeholder.length);
    });
  };

  const isNew = !sha && Boolean(newDir);
  const dirty = source !== saved;
  // The page this note is read at, for the header's switch back to view mode.
  const [viewHref, setViewHref] = useState<string>();
  useEffect(() => {
    setEditorExit({ href: viewHref, dirty });
    return () => setEditorExit(undefined);
  }, [viewHref, dirty]);
  const format = (path ?? "").endsWith(".md") ? "md" : "mdx";
  // A cover's settings file (_subject.yml / _chapter.yml): YAML, not a note.
  const isSettings = (path ?? "").endsWith(".yml");

  // Names are made, never typed: a new section's file follows its title, a new
  // chapter's folder its name, and a new slide's file its heading.
  const fileName = slidePrefix
    ? `${slidePrefix}-${slugify(slideHeading(source) ?? "") || "slide"}`
    : slugify(titleOf(source) ?? "");
  const chapterSlug = slugify(chapter);
  const newPath =
    newDir && fileName ? `${newDir}${askChapter ? (chapterSlug ? `/${chapterSlug}` : "") : ""}/${fileName}.mdx` : undefined;
  const targetPath = isNew ? newPath : path;

  const refresh = useCallback(async () => {
    const next = await editorState();
    setState(next);
    if (next.access !== "ok" || !editPath) return;
    if (justCreated.current === editPath) {
      justCreated.current = undefined;
      return;
    }
    const result = await loadNote(editPath);
    if (result.ok) {
      setPath(result.path);
      setSha(result.sha);
      const titleSlide = !/\/_intro\.mdx?$/.test(result.path);
      let text = result.source;
      let added = false;
      if (insertAt.current !== undefined) {
        // The new slide goes right after slide N: a heading to rename, and room to write.
        const parts = sourceSlides(text, titleSlide);
        const end = parts[Math.min(parts.length - 1, insertAt.current)]?.end ?? text.length;
        const before = text.slice(0, end);
        const lead = before === "" || before.endsWith("\n\n") ? "" : before.endsWith("\n") ? "\n" : "\n\n";
        const tail = end < text.length ? "\n" : "";
        text = `${before}${lead}${NEW_SLIDE}${tail}${text.slice(end)}`;
        openAt.current = Math.min(parts.length - 1, insertAt.current) + 1;
        insertAt.current = undefined;
        added = true;
      }
      setSource(text);
      setSaved(result.source);
      if (openAt.current !== undefined) {
        const all = sourceSlides(text, titleSlide);
        const at = Math.min(all.length - 1, openAt.current);
        setSlide(at);
        setRange(all[at]);
        window.history.replaceState(window.history.state, "", `/edit?path=${encodeURIComponent(result.path)}&slide=${at}`);
      }
      setStatus({
        kind: "info",
        text: added ? "A new slide, added after the one you were on: rename its heading, write it, then Save." : "Loaded the latest version from GitHub.",
        href: result.href,
      });
      setViewHref(result.href);
    } else if (createMissing && result.missing) {
      // A missing cover settings file starts from the title the cover shows (?title=).
      const shownTitle = coverTitle.current;
      const start = result.missing.path.endsWith("_subject.yml")
        ? `title: ${shownTitle}\ndescription: \n`
        : result.missing.path.endsWith("_chapter.yml")
          ? `title: ${shownTitle}\n`
          : INTRO_TEMPLATE;
      setPath(result.missing.path);
      setViewHref(result.missing.href);
      setSha(undefined);
      setSource(start);
      setSaved("");
      setStatus({ kind: "info", text: "A new file: write it, then Create." });
    } else {
      setStatus({ kind: "error", text: result.message });
    }
    setLoaded(true);
  }, [editPath, createMissing]);

  useEffect(() => {
    // Loading the note from GitHub once, when the editor opens.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void refresh();
  }, [refresh]);

  // Re-render the preview shortly after typing stops.
  useEffect(() => {
    if (state?.access !== "ok" || !loaded) return;
    clearTimeout(previewTimer.current);
    previewTimer.current = setTimeout(async () => {
      // One slide: its text, plus the footnotes it cites from elsewhere in the file.
      const text = isSettings
        ? `\`\`\`yaml\n${source}\n\`\`\``
        : range
          ? `${source.slice(range.start, range.end)}\n\n${footnoteDefinitions(source, range)}`
          : source;
      const result = await previewNote(text, format);
      setPreview(result.ok ? { title: result.title, body: result.body } : { error: result.message });
    }, 600);
    return () => clearTimeout(previewTimer.current);
  }, [source, range, format, isSettings, state?.access, loaded]);

  // Warn before leaving with unsaved changes.
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const save = useCallback(() => {
    if (saving) return;
    if (askChapter && isNew && !chapterSlug) {
      setStatus({ kind: "error", text: "Give the new chapter a name." });
      return;
    }
    if (isNew && !slidePrefix && !fileName) {
      setStatus({ kind: "error", text: "Give the new section a name." });
      return;
    }
    if (!targetPath) return;
    startSaving(async () => {
      setStatus({ kind: "info", text: "Saving to GitHub…" });
      if (askChapter && isNew && newDir) {
        // A new chapter gets its _chapter.yml first: the name as typed as
        // its title, and the next place in order.
        const title = chapter.trim();
        const made = await createChapter(newDir, chapterSlug, title, (chapters[newSubject] ?? []).length + 1);
        if (!made.ok) {
          setStatus({ kind: "error", text: made.message });
          return;
        }
      }
      const result = await saveNote(targetPath, source, sha);
      if (!result.ok) {
        setStatus({ kind: "error", text: result.message });
        return;
      }
      setSha(result.sha);
      setSaved(source);
      setViewHref(result.href);
      setPath(targetPath);
      setStatus({
        kind: "saved",
        text: /^\s*```agent\b/m.test(source)
          ? "Saved to GitHub. Claude is now acting on the agent instructions (a GitHub Action, .github/workflows/agent-prompts.yml). The site isn't rebuilt until it has finished and committed the result, so the page shows your change, instructions carried out, in a few minutes."
          : "Saved to GitHub. Vercel is rebuilding the site; the page shows the change in a minute or two.",
        href: result.href,
      });
      if (isNew) {
        justCreated.current = targetPath;
        router.replace(`/edit?path=${encodeURIComponent(targetPath)}`);
      }
    });
  }, [targetPath, saving, askChapter, isNew, slidePrefix, fileName, newDir, chapter, chapterSlug, chapters, newSubject, source, sha, router]);

  // Ctrl+S / Cmd+S saves.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "s") {
        event.preventDefault();
        save();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [save]);

  if (!editPath && !newDir) {
    return <p className="empty">Open a note and choose Edit, or choose New section on a subject page.</p>;
  }
  if (!state) return <p className="empty">Opening the editor…</p>;
  if (state.access === "locked") return <Unlock onUnlocked={() => void refresh()} />;
  if (state.access !== "ok") return <p className="editor-status error">{state.message}</p>;

  return (
    <div className="editor">
      <div className="editor-bar">
        <div className="editor-file">
          {isNew ? (
            <>
              <span className="editor-label">
                {slidePrefix ? "New slide in" : askChapter ? "New chapter and section in" : "New section in"}
              </span>
              {!slidePrefix && !askChapter && (chapters[newSubject] ?? []).length > 0 ? (
                <>
                  <code>{newSubject}/</code>
                  <select
                    aria-label="Chapter"
                    value={chapterChoice}
                    onChange={(event) => setPickedChapter(event.target.value)}
                  >
                    {!startChapter && <option value="">(no chapter)</option>}
                    {chapters[newSubject].map((chapter) => (
                      <option key={chapter.slug} value={chapter.slug}>
                        {chapter.title}
                      </option>
                    ))}
                  </select>
                  <code>/</code>
                </>
              ) : (
                <code>{newDir}/</code>
              )}
              {askChapter && (
                <input
                  aria-label="Chapter name"
                  className="editor-name"
                  placeholder="Chapter name"
                  value={chapter}
                  onChange={(event) => {
                    setChapter(event.target.value);
                    if (status?.kind === "error") setStatus(undefined);
                  }}
                />
              )}
              {askChapter && <code>/</code>}
              {!slidePrefix && (
                <input
                  aria-label="Section name"
                  className="editor-name"
                  placeholder="Section name"
                  value={titleOf(source) ?? ""}
                  onChange={(event) => {
                    setSource(withTitle(source, event.target.value));
                    if (status?.kind === "error") setStatus(undefined);
                  }}
                />
              )}
              {/* The file it will be saved as, named from the above (or a slide's heading). */}
              <code className="editor-path" title="Saved as">
                {askChapter ? `${chapterSlug || "…"}/` : ""}
                {fileName || "…"}.mdx
              </code>
            </>
          ) : (
            <>
              <span className="editor-label">Editing</span>
              <code>{path}</code>
              {slide !== undefined && (
                <span className="editor-slides" role="group" aria-label="Slide">
                  <button type="button" onClick={() => goToSlide(slide - 1)} disabled={slide === 0} aria-label="Previous slide">
                    ‹
                  </button>
                  <span>
                    Slide {slide + 1} of {slideCount}
                  </span>
                  <button
                    type="button"
                    onClick={() => goToSlide(slide + 1)}
                    disabled={slide >= slideCount - 1}
                    aria-label="Next slide"
                  >
                    ›
                  </button>
                  <button type="button" className="link-button" onClick={() => goToSlide(undefined)}>
                    Whole note
                  </button>
                </span>
              )}
              {slide === undefined && sha && !isSettings && (
                <button type="button" className="link-button editor-by-slide" onClick={() => goToSlide(0)}>
                  By slide
                </button>
              )}
            </>
          )}
        </div>
        <div className="editor-actions">
          {dirty && <span className="editor-dirty">Unsaved changes</span>}
          <button
            type="button"
            className="editor-insert"
            onClick={insertPrompt}
            disabled={!loaded}
            title="Insert a ```agent block: instructions for an AI code editor. Hidden from readers."
          >
            + AI prompt
          </button>
          <button
            type="button"
            className="editor-insert"
            onClick={insertNotes}
            disabled={!loaded || isSettings}
            title="Add presenter notes to the slide the cursor is in (a ```notes block under its heading). Hidden from readers; press P while presenting to see them."
          >
            + Notes
          </button>
          <button type="button" className="editor-save" onClick={save} disabled={saving || (!isNew && !targetPath) || !loaded || (!dirty && !isNew)}>
            {saving ? "Saving…" : !sha ? "Create" : "Save"}
          </button>
        </div>
      </div>

      {status && (
        <p className={`editor-status ${status.kind}`} role="status">
          {status.text}{" "}
          {status.href && status.kind === "saved" && <Link href={status.href}>Open the page</Link>}
          {status.kind === "error" && sha && (
            <button type="button" className="link-button" onClick={() => void refresh()}>
              Reload
            </button>
          )}
        </p>
      )}

      <div className="editor-panes">
        <textarea
          ref={textarea}
          className="editor-source"
          aria-label="Note source (Markdown / MDX)"
          spellCheck
          value={shown}
          onChange={(event) => setShown(event.target.value)}
          disabled={!loaded}
        />
        <div className="editor-preview margin-host" aria-label="Preview">
          <article className="with-margin note">
            {preview?.title && (
              <header className="note-header">
                <h1>{preview.title}</h1>
              </header>
            )}
            {preview?.error ? <p className="editor-status error">{preview.error}</p> : <div className="prose">{preview?.body}</div>}
          </article>
        </div>
      </div>
    </div>
  );
}
