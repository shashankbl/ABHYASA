"use client";

import { useSyncExternalStore } from "react";
import { isEditMode, setEditMode, subscribeEditMode } from "@/lib/edit-mode";

/**
 * One button that switches between view mode and edit mode. Pressed (edit
 * mode), it shows the editing controls across the site; see lib/edit-mode.ts.
 */
export function EditModeToggle() {
  // The server renders view mode; the browser reads the real choice.
  const editing = useSyncExternalStore(subscribeEditMode, isEditMode, () => false);
  const label = editing ? "Edit mode is on: switch to view mode" : "Switch to edit mode";

  return (
    <button
      type="button"
      className="edit-mode-toggle"
      aria-pressed={editing}
      onClick={() => setEditMode(!editing)}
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
