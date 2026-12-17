import type { Metadata } from "next";
import { Suspense } from "react";
import { SITE_TITLE } from "@/lib/site";
import { LoginForm, LoginFormSkeleton } from "./login-form";

export const metadata: Metadata = { title: "Enter passcode" };

export default function LoginPage() {
  return (
    <main className="login">
      <div className="leaf login-card">
        <p className="login-mark" lang="sa" aria-hidden>
          अभ्यास
        </p>
        <h1>{SITE_TITLE}</h1>
        <p className="muted">Deep Study of AI</p>
        <Suspense fallback={<LoginFormSkeleton />}>
          <LoginForm />
        </Suspense>
      </div>
    </main>
  );
}
