/**
 * Typefaces for downloaded HTML, served from jsDelivr at the versions the site
 * bundles. The site itself declares the same ET Book faces in
 * styles/et-book.css and imports the @fontsource packages in app/layout.tsx;
 * keep the three in step.
 */

const CDN = "https://cdn.jsdelivr.net/npm";
const TUFTE_VERSION = process.env.ABHYASA_TUFTE_CSS_VERSION;
const MONO_VERSION = process.env.ABHYASA_JETBRAINS_MONO_VERSION;
const TIRO_VERSION = process.env.ABHYASA_TIRO_VERSION;

const ET_BOOK_FACES = [
  { family: "et-book", file: "et-book-roman-line-figures", weight: "normal", style: "normal" },
  { family: "et-book", file: "et-book-display-italic-old-style-figures", weight: "normal", style: "italic" },
  { family: "et-book", file: "et-book-bold-line-figures", weight: "bold", style: "normal" },
  { family: "et-book-roman-old-style", file: "et-book-roman-old-style-figures", weight: "normal", style: "normal" },
];

/** @font-face rules for ET Book, to put in a <style> element. */
export function etBookFontFaces(): string {
  return ET_BOOK_FACES.map(
    ({ family, file, weight, style }) =>
      `@font-face { font-family: "${family}"; src: url("${CDN}/tufte-css@${TUFTE_VERSION}/et-book/${file}/${file}.woff") format("woff"); font-weight: ${weight}; font-style: ${style}; font-display: swap; }`,
  ).join("\n");
}

/** <link> elements for the monospace and Devanagari typefaces. */
export function fontStylesheetLinks(): string {
  return [
    `${CDN}/@fontsource/jetbrains-mono@${MONO_VERSION}/400.css`,
    `${CDN}/@fontsource/jetbrains-mono@${MONO_VERSION}/600.css`,
    `${CDN}/@fontsource/tiro-devanagari-sanskrit@${TIRO_VERSION}/400.css`,
  ]
    .map((href) => `<link rel="stylesheet" href="${href}">`)
    .join("\n");
}
