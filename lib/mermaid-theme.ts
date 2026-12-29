import type { Theme } from "./theme";

/**
 * Mermaid settings shared by the site (components/mermaid-diagram.tsx) and
 * downloaded HTML (lib/export.ts): thin lines in the page's ink on its paper,
 * labels in Lato, the one accent kept for notes. One set per theme; colours
 * mirror the variables in styles/prose.css.
 */

const FONT = '"Lato", "Noto Sans", "Noto Sans Devanagari", -apple-system, "Segoe UI", Roboto, Arial, sans-serif';

const COLOURS = {
  // Paper and accent are the slides' (--slide-paper, --slide-accent in styles/prose.css).
  light: { paper: "#f5f8fc", ink: "#111111", inset: "#e9eff7", rule: "#c5d0de", accent: "#1f5fa8" },
  dark: { paper: "#121822", ink: "#dddddd", inset: "#1a2230", rule: "#33415a", accent: "#7fb0ea" },
} as const;

export function mermaidConfig(theme: Theme) {
  const c = COLOURS[theme];
  return {
    startOnLoad: false,
    securityLevel: "strict",
    theme: "base",
    themeVariables: {
      darkMode: theme === "dark",
      fontFamily: FONT,
      fontSize: "17px",
      background: "transparent",
      primaryColor: c.paper,
      primaryTextColor: c.ink,
      primaryBorderColor: c.ink,
      secondaryColor: c.inset,
      tertiaryColor: c.paper,
      lineColor: c.ink,
      textColor: c.ink,
      edgeLabelBackground: c.paper,
      clusterBkg: c.inset,
      clusterBorder: c.rule,
      noteBkgColor: c.inset,
      noteBorderColor: c.accent,
      noteTextColor: c.ink,
      // Sequence diagrams (protocol handshakes): actors, messages and their labels.
      actorBkg: c.paper,
      actorBorder: c.ink,
      actorTextColor: c.ink,
      actorLineColor: c.rule,
      signalColor: c.ink,
      signalTextColor: c.ink,
      labelBoxBkgColor: c.inset,
      labelBoxBorderColor: c.rule,
      labelTextColor: c.ink,
      loopTextColor: c.ink,
      activationBkgColor: c.inset,
      activationBorderColor: c.ink,
    },
  } as const;
}
