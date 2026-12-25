import type { Metadata, Viewport } from "next";
import { SITE_TITLE } from "@/lib/site";
import { EDIT_MODE_INIT_SCRIPT } from "@/lib/edit-mode";
import { DEFAULT_THEME, THEME_INIT_SCRIPT } from "@/lib/theme";
// Typefaces, bundled with the site. Downloaded HTML loads the same files from
// jsDelivr (FONT_FILES in lib/fonts.ts); keep the two lists in step.
import "@fontsource/lato/400.css";
import "@fontsource/lato/400-italic.css";
import "@fontsource/lato/700.css";
import "@fontsource/lato/700-italic.css";
// Lato has no Greek; Noto Sans fills in letters such as θ and η.
import "@fontsource/noto-sans/greek-400.css";
import "@fontsource/noto-sans/greek-400-italic.css";
import "@fontsource/noto-sans/greek-700.css";
// Source Serif 4: the text of notes (with Greek), set like a paper.
import "@fontsource/source-serif-4/400.css";
import "@fontsource/source-serif-4/400-italic.css";
import "@fontsource/source-serif-4/700.css";
import "@fontsource/source-serif-4/700-italic.css";
// Slides are set in Google Sans (styles/prose.css, --font-slide).
import "@fontsource/google-sans/400.css";
import "@fontsource/google-sans/400-italic.css";
import "@fontsource/google-sans/500.css";
import "@fontsource/google-sans/700.css";
import "@fontsource/google-sans/700-italic.css";
import "@fontsource/jetbrains-mono/400.css";
import "@fontsource/jetbrains-mono/600.css";
import "@fontsource/noto-sans-devanagari/400.css";
import "katex/dist/katex.min.css";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: SITE_TITLE, template: `%s · ${SITE_TITLE}` },
  description: "Study notes: interactive documents and Jupyter notebooks.",
  robots: { index: false, follow: false },
  // The notes are in English; a French reference or Sanskrit quote shouldn't
  // make Chrome offer to translate the page. (<meta name="google" content="notranslate">)
  other: { google: "notranslate" },
};

export const viewport: Viewport = {
  colorScheme: "dark light",
  themeColor: "#151515",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // The init script may switch data-theme before React hydrates, hence suppressHydrationWarning.
    <html lang="en" translate="no" data-theme={DEFAULT_THEME} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT + EDIT_MODE_INIT_SCRIPT }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
