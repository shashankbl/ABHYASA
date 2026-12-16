"use client";

import { useEffect, useRef, useState } from "react";
import type p5 from "p5";

/**
 * A ```p5 fence, run in p5's instance mode. The fence body is a function body
 * that receives `p` (the sketch) and `width` (the space available, in px):
 *
 *   p.setup = () => p.createCanvas(width, 240);
 *   p.draw  = () => { p.background(240); p.circle(p.mouseX, p.mouseY, 24); };
 */
export function P5Sketch({ code }: { code: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [error, setError] = useState<string>();

  useEffect(() => {
    const container = ref.current;
    if (!container) return;
    let cancelled = false;
    let instance: p5 | undefined;

    (async () => {
      const { default: P5 } = await import("p5");
      if (cancelled) return;
      try {
        // The sketch is the note author's own code, compiled like any other script.
        const body = new Function("p", "width", code) as (p: p5, width: number) => void;
        instance = new P5((p: p5) => body(p, container.clientWidth), container);
        setError(undefined);
      } catch (err) {
        setError(err instanceof Error ? err.message : String(err));
      }
    })();

    return () => {
      cancelled = true;
      instance?.remove();
    };
  }, [code]);

  return (
    <figure className="live-block p5-block">
      <div ref={ref} />
      {error && (
        <figcaption className="live-error">
          <strong>This sketch stopped with an error.</strong>
          <pre>{error}</pre>
        </figcaption>
      )}
    </figure>
  );
}
