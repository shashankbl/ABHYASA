"use client";

import { useEffect, useId, useRef, useState } from "react";
import { mermaidConfig } from "@/lib/mermaid-theme";
import { currentTheme, subscribeTheme } from "@/lib/theme";

/** A ```mermaid fence, drawn in the browser, and redrawn when the theme switches. */
export function MermaidDiagram({ chart }: { chart: string }) {
  const id = "mermaid-" + useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const ref = useRef<HTMLDivElement>(null);
  const [error, setError] = useState<string>();

  useEffect(() => {
    let cancelled = false;
    let run = 0;

    async function draw() {
      const attempt = ++run;
      const { default: mermaid } = await import("mermaid");
      mermaid.initialize({ ...mermaidConfig(currentTheme()) });
      try {
        // Measure labels in the real typeface, not a fallback.
        await document.fonts.ready;
        // (Mermaid's bindFunctions isn't called: it wires click and tooltip
        // handlers that no note uses, and its hover tooltips throw, needing a
        // d3 transition module the bundle leaves out.)
        const { svg } = await mermaid.render(`${id}-${attempt}`, chart);
        if (cancelled || attempt !== run || !ref.current) return;
        ref.current.innerHTML = svg;
        setError(undefined);
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : String(err));
      }
    }

    draw();
    const unsubscribe = subscribeTheme(draw);
    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, [chart, id]);

  return (
    <figure className="live-block mermaid-block">
      <div ref={ref} role="img" aria-label="Diagram" />
      {error && (
        <figcaption className="live-error">
          <strong>Mermaid couldn&apos;t draw this diagram.</strong>
          <pre>{error}</pre>
        </figcaption>
      )}
    </figure>
  );
}
