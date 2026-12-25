"use client";

import { useEffect, useRef, useState } from "react";
import { SITE_OWNER } from "@/lib/site";
import { SLIDES_STORAGE_KEY, startPresentation } from "@/lib/slides";

type Mode = "page" | "window" | "full";

function savedView(): "slides" | "one-page" {
  try {
    return localStorage.getItem(SLIDES_STORAGE_KEY) === "one-page" ? "one-page" : "slides";
  } catch {
    return "slides";
  }
}

function saveView(view: "slides" | "one-page") {
  try {
    localStorage.setItem(SLIDES_STORAGE_KEY, view);
  } catch {}
}

/**
 * Beside a note's title (and under a subject's description). The note opens
 * as slides on the page unless the reader chose one page; these buttons switch
 * between the two and present in the window or full screen.
 */
export function PresentButtons() {
  const ref = useRef<HTMLSpanElement>(null);
  const [mode, setMode] = useState<Mode | null>(null);

  useEffect(() => {
    const host = ref.current?.closest<HTMLElement>(".margin-host");
    if (!host) return;
    const follow = (event: Event) => setMode((event as CustomEvent<Mode | null>).detail);
    host.addEventListener("abhyasa-slides", follow);
    const controller = savedView() === "slides" ? startPresentation(host, "page", SITE_OWNER) : null;
    return () => {
      host.removeEventListener("abhyasa-slides", follow);
      controller?.stop();
    };
  }, []);

  const present = (next: Mode) => {
    const host = ref.current?.closest<HTMLElement>(".margin-host");
    if (!host) return;
    if (next === "page") saveView("slides");
    startPresentation(host, next, SITE_OWNER);
  };
  const onePage = () => {
    saveView("one-page");
    const host = ref.current?.closest<HTMLElement>(".margin-host") as (HTMLElement & { abhyasaSlides?: { stop(): void } }) | null;
    host?.abhyasaSlides?.stop();
  };

  return (
    <span className="present-buttons" ref={ref}>
      {mode === null ? (
        <button type="button" className="download" onClick={() => present("page")} title="Show the note as slides">
          Slides
        </button>
      ) : (
        <button type="button" className="download" onClick={onePage} title="Show the whole note as one page">
          One page
        </button>
      )}
      <button type="button" className="download" onClick={() => present("window")} title="Present in this window">
        Present
      </button>
      <button type="button" className="download" onClick={() => present("full")} title="Present full screen">
        Full screen
      </button>
    </span>
  );
}
