import type { Metadata, Viewport } from "next";
import { SITE_TITLE } from "@/lib/site";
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
import "@fontsource/jetbrains-mono/400.css";
import "@fontsource/jetbrains-mono/600.css";
import "@fontsource/noto-sans-devanagari/400.css";
import "katex/dist/katex.min.css";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: SITE_TITLE, template: `%s · ${SITE_TITLE}` },
  description: "Study notes: interactive documents and Jupyter notebooks.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  colorScheme: "light",
  themeColor: "#fffff8",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
