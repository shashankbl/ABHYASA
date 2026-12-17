/**
 * View and edit modes. In edit mode the site shows its editing controls (Edit
 * links, pencils beside documents, New section / New chapter); in view mode
 * they're hidden. The mode lives on <html data-edit-mode="on">, so CSS does
 * the hiding (`.edit-only` in app/globals.css), and is remembered in
 * localStorage. View is the default.
 */

export const EDIT_MODE_STORAGE_KEY = "abhyasa-edit-mode";

/** Runs in <head> before the page paints, so edit mode survives reloads without a flash. */
export const EDIT_MODE_INIT_SCRIPT = `(function(){try{if(localStorage.getItem(${JSON.stringify(EDIT_MODE_STORAGE_KEY)})==="on")document.documentElement.dataset.editMode="on";}catch(e){}})();`;

export function isEditMode(): boolean {
  if (typeof document === "undefined") return false;
  return document.documentElement.dataset.editMode === "on";
}

export function setEditMode(on: boolean) {
  if (on) document.documentElement.dataset.editMode = "on";
  else delete document.documentElement.dataset.editMode;
  try {
    localStorage.setItem(EDIT_MODE_STORAGE_KEY, on ? "on" : "off");
  } catch {
    // Storage disabled: the switch still works for this page.
  }
}

/** Calls `onChange` whenever the mode switches. Returns an unsubscribe function. */
export function subscribeEditMode(onChange: () => void): () => void {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-edit-mode"] });
  return () => observer.disconnect();
}

/**
 * Where switching to view mode should take you from the editor (/edit): the
 * page being edited, and whether there are unsaved changes to warn about.
 * The editor keeps this up to date; the header's toggle reads it.
 */
type EditorExit = { href?: string; dirty: boolean };
let editorExit: EditorExit | undefined;

export function setEditorExit(exit: EditorExit | undefined) {
  editorExit = exit;
}

export function getEditorExit(): EditorExit | undefined {
  return editorExit;
}
