import type { Metadata, Viewport } from "next";
// Typefaces, bundled with the site. Downloaded HTML loads the same packages
// from jsDelivr (lib/fonts.ts). ET Book is declared in styles/et-book.css.
import "@fontsource/jetbrains-mono/400.css";
import "@fontsource/jetbrains-mono/600.css";
import "@fontsource/tiro-devanagari-sanskrit/400.css";
import "../styles/et-book.css";
import "katex/dist/katex.min.css";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "ABHYASA", template: "%s · ABHYASA" },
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
