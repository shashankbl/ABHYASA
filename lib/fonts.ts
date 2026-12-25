/**
 * Typefaces for downloaded HTML: the same @fontsource files the site imports
 * in app/layout.tsx, served from jsDelivr at the versions the site bundles.
 * Keep FONT_FILES and those imports in step.
 */

const CDN = "https://cdn.jsdelivr.net/npm";

const FONT_FILES = [
  { pkg: "lato", version: process.env.ABHYASA_LATO_VERSION, files: ["400", "400-italic", "700", "700-italic"] },
  // Lato has no Greek; Noto Sans fills in letters such as θ and η.
  { pkg: "noto-sans", version: process.env.ABHYASA_NOTO_SANS_VERSION, files: ["greek-400", "greek-400-italic", "greek-700"] },
  { pkg: "source-serif-4", version: process.env.ABHYASA_SOURCE_SERIF_VERSION, files: ["400", "400-italic", "700", "700-italic"] },
  { pkg: "google-sans", version: process.env.ABHYASA_GOOGLE_SANS_VERSION, files: ["400", "400-italic", "500", "700", "700-italic"] },
  { pkg: "jetbrains-mono", version: process.env.ABHYASA_JETBRAINS_MONO_VERSION, files: ["400", "600"] },
  { pkg: "noto-sans-devanagari", version: process.env.ABHYASA_NOTO_DEVANAGARI_VERSION, files: ["400"] },
];

/** <link> elements for every typeface a note uses. */
export function fontStylesheetLinks(): string {
  return FONT_FILES.flatMap(({ pkg, version, files }) =>
    files.map((file) => `<link rel="stylesheet" href="${CDN}/@fontsource/${pkg}@${version}/${file}.css">`),
  ).join("\n");
}
