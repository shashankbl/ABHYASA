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
export const SKETCH_PALETTES = {
  light: { paper: [255, 255, 248], ink: [17, 17, 17], soft: [85, 85, 85], accent: [31, 95, 139] },
  dark: { paper: [21, 21, 21], ink: [221, 221, 221], soft: [155, 155, 149], accent: [120, 169, 214] },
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

/** Slide themes (styles/prose.css, "Slide themes"). */
export const SLIDE_THEMES = [
  { id: "paper", label: "Paper" },
  { id: "seminar", label: "Seminar" },
  { id: "journal", label: "Journal" },
] as const;
export type SlideTheme = (typeof SLIDE_THEMES)[number]["id"];
export const SLIDE_THEME_STORAGE_KEY = "abhyasa-slide-theme";
/** The owner's pick: the printed-journal look. The root layout renders it on <html>. */
export const DEFAULT_SLIDE_THEME: SlideTheme = "journal";

/** Sets <html data-slide-theme> from localStorage before paint. */
export const SLIDE_THEME_INIT_SCRIPT = `(function(){try{var t=localStorage.getItem(${JSON.stringify(SLIDE_THEME_STORAGE_KEY)});if(${JSON.stringify(SLIDE_THEMES.map((t) => t.id))}.indexOf(t)>=0)document.documentElement.dataset.slideTheme=t;}catch(e){}})();`;
