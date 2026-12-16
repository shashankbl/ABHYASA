import type { Metadata, Viewport } from "next";
// Typefaces, bundled with the site (and loaded from the same packages on
// jsDelivr by downloaded HTML, see lib/export.ts).
import "@fontsource/eb-garamond/400.css";
import "@fontsource/eb-garamond/400-italic.css";
import "@fontsource/eb-garamond/500.css";
import "@fontsource/eb-garamond/600.css";
import "@fontsource/tiro-devanagari-sanskrit/400.css";
import "katex/dist/katex.min.css";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "ABHYASA", template: "%s · ABHYASA" },
  description: "Study notes: interactive documents and Jupyter notebooks.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  colorScheme: "light",
  themeColor: "#e6d9bb",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
