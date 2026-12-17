/**
 * Mermaid settings shared by the site (components/mermaid-diagram.tsx) and
 * downloaded HTML (lib/export.ts): thin ink lines on the page's paper, labels
 * in Lato, the one accent kept for notes. Colours mirror the variables in
 * styles/prose.css.
 */
export const MERMAID_CONFIG = {
  startOnLoad: false,
  securityLevel: "strict",
  theme: "base",
  themeVariables: {
    fontFamily: '"Lato", "Noto Sans", -apple-system, "Segoe UI", Roboto, Arial, sans-serif',
    fontSize: "17px",
    background: "transparent",
    primaryColor: "#fffff8",
    primaryTextColor: "#111111",
    primaryBorderColor: "#111111",
    secondaryColor: "#f6f6ee",
    tertiaryColor: "#fffff8",
    lineColor: "#111111",
    textColor: "#111111",
    edgeLabelBackground: "#fffff8",
    clusterBkg: "#f6f6ee",
    clusterBorder: "#cccccc",
    noteBkgColor: "#f6f6ee",
    noteBorderColor: "#1f5f8b",
  },
} as const;
