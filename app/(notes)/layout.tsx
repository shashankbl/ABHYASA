import Link from "next/link";

export default function NotesLayout({ children }: LayoutProps<"/">) {
  return (
    <>
      <header className="site-header">
        <Link href="/" className="site-name">
          ABHYASA <span aria-hidden>· अभ्यास</span>
        </Link>
        <form method="post" action="/api/logout">
          <button type="submit" className="link-button">
            Sign out
          </button>
        </form>
      </header>
      <main className="site-main">{children}</main>
    </>
  );
}
