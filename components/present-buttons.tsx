"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import { SITE_OWNER } from "@/lib/site";
import { startPresentation } from "@/lib/slides";
import { DEFAULT_SLIDE_THEME, SLIDE_THEME_STORAGE_KEY, SLIDE_THEMES, type SlideTheme } from "@/lib/theme";

// The slide theme lives on <html data-slide-theme> (set before paint by
// SLIDE_THEME_INIT_SCRIPT); this follows it.
const THEME_EVENT = "abhyasa-slide-theme";
const subscribe = (onChange: () => void) => {
  window.addEventListener(THEME_EVENT, onChange);
  return () => window.removeEventListener(THEME_EVENT, onChange);
};
const currentSlideTheme = (): SlideTheme =>
  (document.documentElement.dataset.slideTheme as SlideTheme | undefined) ?? DEFAULT_SLIDE_THEME;

function setSlideTheme(theme: SlideTheme) {
  document.documentElement.dataset.slideTheme = theme;
  try {
    localStorage.setItem(SLIDE_THEME_STORAGE_KEY, theme);
  } catch {}
  window.dispatchEvent(new Event(THEME_EVENT));
  // Type sizes differ a little between looks: cut the slides again.
  window.dispatchEvent(new Event("resize"));
}

/**
 * Beside a note's title (and under a subject's description). Notes are
 * slides: this starts them on the page, its buttons present them in the
 * window or full screen, and its menu picks the slides' theme.
 */
export function PresentButtons() {
  const ref = useRef<HTMLSpanElement>(null);
  const theme = useSyncExternalStore(subscribe, currentSlideTheme, () => DEFAULT_SLIDE_THEME);

  useEffect(() => {
    const host = ref.current?.closest<HTMLElement>(".margin-host");
    if (!host) return;
    const controller = startPresentation(host, "page", SITE_OWNER);
    return () => controller?.stop();
  }, []);

  const present = (mode: "window" | "full") => {
    const host = ref.current?.closest<HTMLElement>(".margin-host");
    if (host) startPresentation(host, mode, SITE_OWNER);
  };

  return (
    <span className="present-buttons" ref={ref}>
      <button type="button" className="download" onClick={() => present("window")} title="Present in this window">
        Present
      </button>
      <button type="button" className="download" onClick={() => present("full")} title="Present full screen">
        Full screen
      </button>
      <select
        className="slide-theme-picker"
        aria-label="Slide theme"
        title="Slide theme"
        value={theme}
        onChange={(event) => setSlideTheme(event.target.value as SlideTheme)}
      >
        {SLIDE_THEMES.map((option) => (
          <option key={option.id} value={option.id}>
            {option.label}
          </option>
        ))}
      </select>
    </span>
  );
}
