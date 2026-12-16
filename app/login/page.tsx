import type { Metadata } from "next";
import { Suspense } from "react";
import { LoginForm, LoginFormSkeleton } from "./login-form";

export const metadata: Metadata = { title: "Enter passcode" };

export default function LoginPage() {
  return (
    <main className="login">
      <div className="leaf login-card">
        <p className="login-mark" lang="sa" aria-hidden>
          अभ्यास
        </p>
        <h1>ABHYASA</h1>
        <p className="muted">These notes are private. Enter the passcode to continue.</p>
        <Suspense fallback={<LoginFormSkeleton />}>
          <LoginForm />
        </Suspense>
      </div>
    </main>
  );
}
