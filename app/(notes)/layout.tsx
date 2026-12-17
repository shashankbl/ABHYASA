import Link from "next/link";
import { EditModeToggle } from "@/components/edit-mode-toggle";
import { ThemeToggle } from "@/components/theme-toggle";
import { editingEnabled } from "@/lib/editor";
import { SITE_OWNER, SITE_TITLE, SITE_TITLE_DEVANAGARI } from "@/lib/site";

export default function NotesLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="leaf">
      <header className="masthead">
        <Link href="/" className="masthead-title">
          {/* The site icon (app/icon.svg): an open book under a lamp's flame. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="masthead-icon" src="/icon.svg" alt="" width={28} height={28} />
          <span className="latin">{SITE_TITLE}</span>
          <span className="deva" lang="sa">
            {SITE_TITLE_DEVANAGARI}
          </span>
        </Link>
        <div className="masthead-actions">
          {editingEnabled() && <EditModeToggle />}
          <ThemeToggle />
          <Link href="/help" className="help-button" aria-label="User guide" title="User guide">
            ?
          </Link>
          <form method="post" action="/api/logout">
            <button type="submit" className="sign-out">
              Sign out
            </button>
          </form>
        </div>
      </header>
      <main>{children}</main>
      <footer className="site-footer">
        <p>
          <em>Abhyāsa</em>, steady practice: interactive documents and Jupyter notebooks, curated by subject.
        </p>
        <p className="copyright">© {SITE_OWNER}</p>
      </footer>
    </div>
  );
}
