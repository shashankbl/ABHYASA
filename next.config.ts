import fs from "node:fs";
import path from "node:path";
import type { NextConfig } from "next";

/** Installed version of a dependency, so downloaded HTML pins the same CDN files the site uses. */
function installedVersion(pkg: string): string {
  const file = path.join(process.cwd(), "node_modules", pkg, "package.json");
  return JSON.parse(fs.readFileSync(file, "utf8")).version;
}

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,

  env: {
    ABHYASA_MERMAID_VERSION: installedVersion("mermaid"),
    ABHYASA_P5_VERSION: installedVersion("p5"),
    ABHYASA_KATEX_VERSION: installedVersion("katex"),
    ABHYASA_LATO_VERSION: installedVersion("@fontsource/lato"),
    ABHYASA_NOTO_SANS_VERSION: installedVersion("@fontsource/noto-sans"),
    ABHYASA_SOURCE_SERIF_VERSION: installedVersion("@fontsource/source-serif-4"),
    ABHYASA_GOOGLE_SANS_VERSION: installedVersion("@fontsource/google-sans"),
    ABHYASA_JETBRAINS_MONO_VERSION: installedVersion("@fontsource/jetbrains-mono"),
    ABHYASA_NOTO_DEVANAGARI_VERSION: installedVersion("@fontsource/noto-sans-devanagari"),
  },

  // Notes are read from disk; make sure they ship with every server function.
  outputFileTracingIncludes: {
    "/**": ["./content/**/*", "./styles/**/*", "./docs/**/*"],
  },

  async headers() {
    return [
      {
        // Private notes: keep them out of search engines.
        source: "/:path*",
        headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }],
      },
    ];
  },
};

export default nextConfig;
