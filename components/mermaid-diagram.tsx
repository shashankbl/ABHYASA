"use client";

import { useEffect, useId, useRef, useState } from "react";

const darkQuery = "(prefers-color-scheme: dark)";

/** A ```mermaid fence, drawn in the browser. Redraws when the colour scheme flips. */
export function MermaidDiagram({ chart }: { chart: string }) {
  const id = "mermaid-" + useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const ref = useRef<HTMLDivElement>(null);
  const [error, setError] = useState<string>();

  useEffect(() => {
    let cancelled = false;
    const media = window.matchMedia(darkQuery);

    async function draw() {
      const { default: mermaid } = await import("mermaid");
      mermaid.initialize({
        startOnLoad: false,
        securityLevel: "strict",
        theme: media.matches ? "dark" : "default",
      });
      try {
        const { svg, bindFunctions } = await mermaid.render(id, chart);
        if (cancelled || !ref.current) return;
        ref.current.innerHTML = svg;
        bindFunctions?.(ref.current);
        setError(undefined);
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : String(err));
      }
    }

    draw();
    media.addEventListener("change", draw);
    return () => {
      cancelled = true;
      media.removeEventListener("change", draw);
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
