"use client";

import { usePathname, useRouter } from "next/navigation";
import { useSyncExternalStore } from "react";
import { getEditorExit, isEditMode, setEditMode, subscribeEditMode } from "@/lib/edit-mode";

/**
 * One button that switches between view mode and edit mode. Pressed (edit
 * mode), it shows the editing controls across the site; see lib/edit-mode.ts.
 */
export function EditModeToggle() {
  // The server renders view mode; the browser reads the real choice.
  const editing = useSyncExternalStore(subscribeEditMode, isEditMode, () => false);
  const pathname = usePathname();
  const router = useRouter();

  const toggle = () => {
    if (!editing) return setEditMode(true);
    // Leaving edit mode from the editor goes back to reading the note.
    if (pathname === "/edit") {
      const exit = getEditorExit();
      if (exit?.dirty && !window.confirm("Discard your unsaved changes and switch to view mode?")) return;
      setEditMode(false);
      if (exit?.href) router.push(exit.href);
      else router.back();
      return;
    }
    setEditMode(false);
  };
  const label = editing ? "Edit mode is on: switch to view mode" : "Switch to edit mode";

  return (
    <button
      type="button"
      className="edit-mode-toggle"
      aria-pressed={editing}
      onClick={toggle}
      aria-label={label}
      title={label}
    >
      <svg viewBox="0 0 24 24" aria-hidden focusable="false">
        <path d="M4 20h4L19 9a2.1 2.1 0 0 0-4-4L4 16v4Z" />
        <path d="M13.5 6.5l4 4" />
      </svg>
      <span className="edit-mode-label">{editing ? "Editing" : "Edit"}</span>
    </button>
  );
}
