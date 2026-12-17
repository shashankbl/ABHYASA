"use client";

import { useEffect, useRef, useState } from "react";
import type p5 from "p5";
import { currentTheme, SKETCH_PALETTES, subscribeTheme } from "@/lib/theme";

/** What a sketch gets as `theme`: the current palette, kept up to date in place. */
export type SketchTheme = { dark: boolean; paper: number[]; ink: number[]; soft: number[]; accent: number[] };

function paletteFor(dark: boolean): SketchTheme {
  const palette = SKETCH_PALETTES[dark ? "dark" : "light"];
  return { dark, paper: [...palette.paper], ink: [...palette.ink], soft: [...palette.soft], accent: [...palette.accent] };
}

/**
 * A ```p5 fence, run in p5's instance mode. The fence body is a function body
 * that receives `p` (the sketch), `width` (the space available, in px) and
 * `theme` (the page's colours as [r, g, b]: paper, ink, soft, accent, and
 * `dark`). `theme` changes in place when the reader switches themes, so read
 * it inside draw():
 *
 *   p.setup = () => p.createCanvas(width, 240);
 *   p.draw  = () => { p.background(...theme.paper); p.fill(...theme.accent); p.circle(p.mouseX, p.mouseY, 24); };
 */
export function P5Sketch({ code }: { code: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [error, setError] = useState<string>();

  useEffect(() => {
    const container = ref.current;
    if (!container) return;
    let cancelled = false;
    let instance: p5 | undefined;
    const theme = paletteFor(currentTheme() === "dark");
    const unsubscribe = subscribeTheme(() => Object.assign(theme, paletteFor(currentTheme() === "dark")));

    (async () => {
      const { default: P5 } = await import("p5");
      if (cancelled) return;
      try {
        // The sketch is the note author's own code, compiled like any other script.
        const body = new Function("p", "width", "theme", code) as (p: p5, width: number, theme: SketchTheme) => void;
        instance = new P5((p: p5) => body(p, container.clientWidth, theme), container);
        setError(undefined);
      } catch (err) {
        setError(err instanceof Error ? err.message : String(err));
      }
    })();

    return () => {
      cancelled = true;
      unsubscribe();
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
