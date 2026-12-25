import Link from "next/link";
import type { ReactNode } from "react";
import { CopyLink } from "./copy-link";

export type Crumb = { label: string; href?: string };

/**
 * Every page inside the gate: the address bar across the top, then three
 * columns: the menu on the left, and the text with its margin on the right.
 * Without a menu (the Notes page), the content takes the full width.
 */
export function PageFrame({
  crumbs,
  trail,
  menu,
  children,
}: {
  crumbs: Crumb[];
  /** In place of `crumbs`' list: a path built elsewhere (the editor's, from its query string). */
  trail?: ReactNode;
  menu?: ReactNode;
  children: ReactNode;
}) {
  return (
    <>
      <nav className="address-bar" aria-label="Breadcrumb">
        {trail ?? (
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
        )}
        <CopyLink />
      </nav>
      <div className={menu ? "columns" : "columns single"}>
        {menu}
        <div className="margin-host">{children}</div>
      </div>
    </>
  );
}
