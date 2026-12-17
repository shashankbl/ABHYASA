import type { Metadata } from "next";
import { Suspense } from "react";
import { ThemeToggle } from "@/components/theme-toggle";
import { SITE_TITLE } from "@/lib/site";
import { LoginForm, LoginFormSkeleton } from "./login-form";

export const metadata: Metadata = { title: "Enter passcode" };

/** The landing page: the main quote across the top; who this is on the left, the way in on the right. */
export default function LoginPage() {
  return (
    <main className="login">
      <div className="login-corner">
        <ThemeToggle />
      </div>
      <div className="login-grid">
        {/* The main quote, large, across both columns. */}
        <figure className="login-epigraph">
          <blockquote>
            <p lang="sa">विद्याधनं सर्वधनप्रधानम्</p>
            <p className="transliteration" lang="sa-Latn">Vidyādhanaṁ sarvadhanapradhānam</p>
            <p className="translation">“The wealth of knowledge is the supreme wealth.”</p>
          </blockquote>
          <figcaption>Chanakya Neeti</figcaption>
        </figure>
        <section className="login-identity">
          <p className="login-mark" lang="sa" aria-hidden>
            अभ्यास
          </p>
          <h1 className="login-title">
            {/* The site icon (app/icon.svg), as in the header. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img className="login-icon" src="/icon.svg" alt="" width={44} height={44} />
            {SITE_TITLE}
          </h1>
          <p className="login-subtitle">Deep Study Knowledge Base</p>
        </section>
        <section className="login-access" aria-label="Sign in">
          <Suspense fallback={<LoginFormSkeleton />}>
            <LoginForm />
          </Suspense>
        </section>
      </div>
    </main>
  );
}
