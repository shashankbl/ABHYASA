"use client";

import { useEffect, useId, useRef, useState } from "react";
import { MERMAID_CONFIG } from "@/lib/mermaid-theme";

/** A ```mermaid fence, drawn in the browser. */
export function MermaidDiagram({ chart }: { chart: string }) {
  const id = "mermaid-" + useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const ref = useRef<HTMLDivElement>(null);
  const [error, setError] = useState<string>();

  useEffect(() => {
    let cancelled = false;

    (async () => {
      const { default: mermaid } = await import("mermaid");
      mermaid.initialize({ ...MERMAID_CONFIG });
      try {
        // Measure labels in the real typeface, not a fallback.
        await document.fonts.ready;
        const { svg, bindFunctions } = await mermaid.render(id, chart);
        if (cancelled || !ref.current) return;
        ref.current.innerHTML = svg;
        bindFunctions?.(ref.current);
        setError(undefined);
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : String(err));
      }
    })();

    return () => {
      cancelled = true;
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
