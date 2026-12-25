/**
 * Light and dark themes. The theme lives on <html data-theme="…">, so every
 * colour in styles/prose.css follows it; the choice is remembered in
 * localStorage. Light is the default.
 *
 * Used by the site (app/layout.tsx, components/*) and, as plain strings, by
 * downloaded HTML (lib/export.ts).
 */

export type Theme = "light" | "dark";

export const DEFAULT_THEME: Theme = "light";
export const THEME_STORAGE_KEY = "abhyasa-theme";

/**
 * Runs in <head> before the page paints, so a reader who chose light never
 * sees a flash of dark.
 */
export const THEME_INIT_SCRIPT = `(function(){try{var t=localStorage.getItem(${JSON.stringify(THEME_STORAGE_KEY)});if(t==="light"||t==="dark")document.documentElement.dataset.theme=t;}catch(e){}})();`;

/** Colours for p5 sketches, as [r, g, b]; they mirror styles/prose.css. */
// `paper` and `accent` are the slides' (--slide-paper, --slide-accent in
// styles/prose.css), so a sketch sits on the slide in its colours.
export const SKETCH_PALETTES = {
  light: { paper: [251, 246, 234], ink: [17, 17, 17], soft: [85, 85, 85], accent: [140, 37, 49] },
  dark: { paper: [28, 24, 19], ink: [221, 221, 221], soft: [155, 155, 149], accent: [224, 141, 148] },
} as const;

export function currentTheme(): Theme {
  if (typeof document === "undefined") return DEFAULT_THEME;
  return document.documentElement.dataset.theme === "light" ? "light" : "dark";
}

export function setTheme(theme: Theme) {
  document.documentElement.dataset.theme = theme;
  try {
    localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // Private mode or storage disabled: the switch still works for this page.
  }
}

/** Calls `onChange` whenever the theme switches. Returns an unsubscribe function. */
export function subscribeTheme(onChange: () => void): () => void {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  return () => observer.disconnect();
}
