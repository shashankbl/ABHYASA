/**
 * Mermaid settings shared by the site (components/mermaid-diagram.tsx) and
 * downloaded HTML (lib/export.ts): ink on paper, in the note's typeface.
 * Colours mirror the variables in styles/prose.css.
 */
export const MERMAID_CONFIG = {
  startOnLoad: false,
  securityLevel: "strict",
  theme: "base",
  themeVariables: {
    fontFamily: '"EB Garamond", Garamond, Georgia, serif',
    fontSize: "17px",
    background: "transparent",
    primaryColor: "#f8f1e1",
    primaryTextColor: "#2b2118",
    primaryBorderColor: "#7a6a52",
    secondaryColor: "#efe3c7",
    tertiaryColor: "#f3ead6",
    lineColor: "#3b2f24",
    textColor: "#2b2118",
    edgeLabelBackground: "#f3ead6",
    clusterBkg: "#efe3c7",
    clusterBorder: "#7a6a52",
    noteBkgColor: "#f6ecd2",
    noteBorderColor: "#9a7425",
  },
} as const;
