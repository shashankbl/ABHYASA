import Link from "next/link";
import { SITE_TITLE, SITE_TITLE_DEVANAGARI } from "@/lib/site";

export default function NotesLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="leaf">
      <header className="masthead">
        <Link href="/" className="masthead-title">
          <span className="latin">{SITE_TITLE}</span>
          <span className="deva" lang="sa">
            {SITE_TITLE_DEVANAGARI}
          </span>
        </Link>
        <form method="post" action="/api/logout" className="masthead-signout">
          <button type="submit" className="link-button">
            Sign out
          </button>
        </form>
      </header>
      <main>{children}</main>
    </div>
  );
}
