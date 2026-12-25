"use client";

import { useEffect, useRef } from "react";
import { SITE_OWNER } from "@/lib/site";
import { startPresentation } from "@/lib/slides";

/**
 * Beside a note's title (and on a chapter deck's title slide). Notes are
 * slides: this starts them on the page, and its buttons present them in the
 * window or full screen.
 */
export function PresentButtons() {
  const ref = useRef<HTMLSpanElement>(null);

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
    </span>
  );
}
