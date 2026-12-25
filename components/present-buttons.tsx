"use client";

import { useEffect } from "react";
import { SITE_OWNER } from "@/lib/site";
import { startPresentation } from "@/lib/slides";

/** The page's slides: the `.margin-host` holding the `[data-slides]` note or deck. */
function slidesHost(): HTMLElement | null {
  return document.querySelector<HTMLElement>(".margin-host [data-slides]")?.closest<HTMLElement>(".margin-host") ?? null;
}

/**
 * At the top of the left sidebar on a note or a chapter's deck. Notes are
 * slides: this starts them on the page, and its two icon buttons present them
 * in the window or full screen. One per page.
 */
export function PresentButtons() {
  useEffect(() => {
    const host = slidesHost();
    if (!host) return;
    const controller = startPresentation(host, "page", SITE_OWNER);
    return () => controller?.stop();
  }, []);

  const present = (mode: "window" | "full") => {
    // Presenting is for reading; in edit mode the buttons are greyed out and do nothing.
    if (document.documentElement.dataset.editMode === "on") return;
    const host = slidesHost();
    if (host) startPresentation(host, mode, SITE_OWNER);
  };

  return (
    <div className="present-buttons" role="group" aria-label="Present">
      <button type="button" className="present-button" onClick={() => present("window")} title="Present in this window">
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <rect x="3" y="4" width="18" height="12" rx="1.5" />
          <path d="M8 20h8M12 16v4" />
        </svg>
        Present
      </button>
      <button type="button" className="present-button" onClick={() => present("full")} title="Present full screen">
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5" />
        </svg>
        Full screen
      </button>
    </div>
  );
}
