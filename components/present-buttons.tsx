"use client";

import type { MouseEvent } from "react";
import { SITE_OWNER } from "@/lib/site";
import { startPresentation } from "@/lib/slides";

/** Beside a note's title: show the note as slides, in the window or full screen. */
export function PresentButtons() {
  const present = (event: MouseEvent<HTMLButtonElement>, fullscreen: boolean) => {
    const host = event.currentTarget.closest<HTMLElement>(".margin-host");
    if (host) startPresentation(host, fullscreen, SITE_OWNER);
  };
  return (
    <span className="present-buttons">
      <button type="button" className="download" onClick={(e) => present(e, false)} title="Show as slides in this window">
        Slides
      </button>
      <button type="button" className="download" onClick={(e) => present(e, true)} title="Show as slides, full screen">
        Full screen
      </button>
    </span>
  );
}
