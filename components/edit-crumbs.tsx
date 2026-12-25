"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";

/** Where a folder or note of `content/` is read: its title and address (built by app/(notes)/edit/page.tsx). */
export type CrumbPlaces = Record<string, { label: string; href: string }>;

/**
 * The editor's address bar: the path of the note being edited (Notes /
 * collection / subject / chapter / section), then "Edit", so the path stays
 * when you open the editor. The file comes from the query string (`path`, or
 * `new` for a new file's folder), read here because the page itself is static.
 */
export function EditCrumbs({ places }: { places: CrumbPlaces }) {
  const params = useSearchParams();
  const file = params.get("path") ?? params.get("new") ?? "";
  // content/a/b/section.slides/02-x.mdx → content/a/b/section; settings and
  // introduction files (_subject.yml, _chapter.yml, _intro.mdx) → their folder.
  const segments: string[] = [];
  for (const segment of file.split("/").filter(Boolean)) {
    if (segment.endsWith(".slides")) {
      segments.push(segment.slice(0, -".slides".length));
      break;
    }
    if (segment.startsWith("_")) break;
    segments.push(segment.replace(/\.(mdx|md|ipynb)$/, ""));
  }
  const trail = segments
    .map((_, i) => places[segments.slice(0, i + 1).join("/")])
    .filter((place): place is { label: string; href: string } => Boolean(place));
  const crumbs = [{ label: "Notes", href: "/" }, ...trail, { label: "Edit", href: "" }];
  return (
    <ol>
      {crumbs.map((crumb, i) => {
        const last = i === crumbs.length - 1;
        return (
          <li key={i} aria-current={last ? "page" : undefined}>
            {crumb.href && !last ? <Link href={crumb.href}>{crumb.label}</Link> : crumb.label}
          </li>
        );
      })}
    </ol>
  );
}
