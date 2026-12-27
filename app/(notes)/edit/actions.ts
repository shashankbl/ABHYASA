"use server";

import { cookies } from "next/headers";
import type { ReactElement } from "react";
import {
  checkEditorPasscode,
  createEditorToken,
  EDITOR_COOKIE,
  editorPasscodeRequired,
  SESSION_COOKIE,
  SESSION_MAX_AGE_SECONDS,
  verifyEditorToken,
  verifySessionToken,
} from "@/lib/auth";
import { LEADING_HEADING, splitFrontmatter } from "@/lib/content";
import { editablePath, EditorError, editingEnabled, pageHref, readFile, writeFile } from "@/lib/editor";
import { renderMarkdown } from "@/lib/mdx";

/*
 * The editor's server side. Each action is a public POST endpoint, so each
 * checks the sign-in (and the editor passcode, when one is set) itself, and
 * takes paths only through editablePath.
 */

type Access = "ok" | "signed-out" | "locked" | "disabled";

async function access(): Promise<Access> {
  if (!editingEnabled()) return "disabled";
  const jar = await cookies();
  if (!(await verifySessionToken(jar.get(SESSION_COOKIE)?.value))) return "signed-out";
  if (editorPasscodeRequired() && !(await verifyEditorToken(jar.get(EDITOR_COOKIE)?.value))) return "locked";
  return "ok";
}

const MESSAGES: Record<Exclude<Access, "ok">, string> = {
  disabled: "Editing isn't set up on this deployment (ABHYASA_GITHUB_TOKEN is missing).",
  "signed-out": "Your session has ended. Sign in again.",
  locked: "Enter the editor passcode first.",
};

export type EditorState = { access: Access; message?: string };

export async function editorState(): Promise<EditorState> {
  const state = await access();
  return state === "ok" ? { access: state } : { access: state, message: MESSAGES[state] };
}

/** Wrong guesses cost this long, as at sign-in. */
const FAILURE_DELAY_MS = 750;

export async function unlockEditor(passcode: string): Promise<{ ok: boolean; message?: string }> {
  const state = await access();
  if (state !== "locked") return state === "ok" ? { ok: true } : { ok: false, message: MESSAGES[state] };
  if (typeof passcode !== "string" || !(await checkEditorPasscode(passcode))) {
    await new Promise((resolve) => setTimeout(resolve, FAILURE_DELAY_MS));
    return { ok: false, message: "That editor passcode isn't right." };
  }
  (await cookies()).set(EDITOR_COOKIE, await createEditorToken(), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_MAX_AGE_SECONDS,
  });
  return { ok: true };
}

export type LoadResult =
  | { ok: true; path: string; source: string; sha: string; href: string }
  | { ok: false; message: string; missing?: { path: string; href: string } };

export async function loadNote(rawPath: string): Promise<LoadResult> {
  const state = await access();
  if (state !== "ok") return { ok: false, message: MESSAGES[state] };
  const path = editablePath(rawPath);
  if (!path) return { ok: false, message: "Only documents (.mdx or .md) under content/ can be edited here." };
  try {
    const file = await readFile(path);
    if (!file) {
      return { ok: false, message: `${path} isn't on GitHub. It may have been renamed or removed.`, missing: { path, href: pageHref(path) } };
    }
    return { ok: true, path, ...file, href: pageHref(path) };
  } catch (error) {
    return { ok: false, message: error instanceof EditorError ? error.message : "Couldn't read the note from GitHub." };
  }
}

export type SaveResult = { ok: true; sha: string; href: string } | { ok: false; message: string; conflict?: boolean };

/** Commit the note. `sha` is the version the edit began from; none means a new note. */
export async function saveNote(rawPath: string, source: string, sha: string | undefined): Promise<SaveResult> {
  const state = await access();
  if (state !== "ok") return { ok: false, message: MESSAGES[state] };
  const path = editablePath(rawPath);
  if (!path) return { ok: false, message: "That file name can't be used. Use letters, digits and dashes, ending in .mdx or .md." };
  if (typeof source !== "string" || source.length > 500_000) return { ok: false, message: "The note is too long to save here." };
  const verb = sha ? "Edit" : "Add";
  try {
    const newSha = await writeFile(path, source, sha || undefined, `${verb} ${path.replace(/^content\//, "")}\n\nSaved from the Abhyasa editor.`);
    return { ok: true, sha: newSha, href: pageHref(path) };
  } catch (error) {
    if (error instanceof EditorError) return { ok: false, message: error.message, conflict: error.kind === "conflict" };
    return { ok: false, message: "Couldn't save to GitHub." };
  }
}

/**
 * Start a new chapter's _chapter.yml (its title and place), before its first
 * section is saved: content/[<group>/]<subject>/<chapter>/_chapter.yml. A
 * chapter that already has one keeps it.
 */
export async function createChapter(subjectDir: string, chapter: string, title: string, order: number): Promise<{ ok: true } | { ok: false; message: string }> {
  const state = await access();
  if (state !== "ok") return { ok: false, message: MESSAGES[state] };
  const path = editablePath(`${subjectDir}/${chapter}/_chapter.yml`);
  if (!path || typeof title !== "string" || !title.trim() || title.length > 200) return { ok: false, message: "That chapter name can't be used." };
  const lines = [`title: ${JSON.stringify(title.trim())}`];
  if (Number.isInteger(order) && order > 0 && order < 10_000) lines.push(`order: ${order}`);
  try {
    await writeFile(path, `${lines.join("\n")}\n`, undefined, `Add ${path.replace(/^content\//, "")}\n\nSaved from the Abhyasa editor.`);
    return { ok: true };
  } catch (error) {
    if (error instanceof EditorError && error.kind === "exists") return { ok: true };
    return { ok: false, message: error instanceof EditorError ? error.message : "Couldn't save the chapter to GitHub." };
  }
}

export type PreviewResult = { ok: true; title?: string; body: ReactElement } | { ok: false; message: string };

/** The note rendered exactly as the site renders it, from the text being edited. */
export async function previewNote(source: string, format: "mdx" | "md"): Promise<PreviewResult> {
  const state = await access();
  if (state !== "ok") return { ok: false, message: MESSAGES[state] };
  if (typeof source !== "string" || source.length > 500_000) return { ok: false, message: "The note is too long to preview." };
  try {
    const { data, body } = splitFrontmatter(source);
    const title = typeof data.title === "string" ? data.title : LEADING_HEADING.exec(body)?.[1].trim();
    const leading = LEADING_HEADING.exec(body);
    const text = leading && leading[1].trim() === title ? body.slice(leading[0].length) : body;
    return { ok: true, title, body: await renderMarkdown(text, format === "md" ? "md" : "mdx") };
  } catch (error) {
    return { ok: false, message: error instanceof Error ? error.message : "The note couldn't be rendered." };
  }
}
