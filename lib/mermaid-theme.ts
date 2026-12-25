import type { Theme } from "./theme";

/**
 * Mermaid settings shared by the site (components/mermaid-diagram.tsx) and
 * downloaded HTML (lib/export.ts): thin lines in the page's ink on its paper,
 * labels in Lato, the one accent kept for notes. One set per theme; colours
 * mirror the variables in styles/prose.css.
 */

const FONT = '"Lato", "Noto Sans", -apple-system, "Segoe UI", Roboto, Arial, sans-serif';

const COLOURS = {
  // Paper is the slides' (--slide-paper in styles/prose.css), so diagrams sit on the slide.
  light: { paper: "#fbf6ea", ink: "#111111", inset: "#f3ecdc", rule: "#cccccc", accent: "#1f5f8b" },
  dark: { paper: "#1c1813", ink: "#dddddd", inset: "#25201a", rule: "#3b3b3b", accent: "#78a9d6" },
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
    },
  } as const;
}
