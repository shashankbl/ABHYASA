import fs from "node:fs";
import path from "node:path";
import type { NextConfig } from "next";

/** Installed version of a dependency, so downloaded HTML pins the same CDN build the site uses. */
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
  },

  // Notes are read from disk; make sure they ship with every server function.
  outputFileTracingIncludes: {
    "/**": ["./content/**/*", "./styles/**/*"],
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
