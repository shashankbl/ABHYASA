"use client";

import { useSearchParams } from "next/navigation";
import { useState } from "react";

const ERRORS: Record<string, string> = {
  invalid: "That passcode didn't work. Try again.",
  unconfigured: "The site has no passcode set yet. Add ABHYASA_PASSCODE to the environment.",
};

export function LoginForm() {
  const params = useSearchParams();
  const error = ERRORS[params.get("error") ?? ""];
  const [submitting, setSubmitting] = useState(false);

  return (
    <form method="post" action="/api/login" onSubmit={() => setSubmitting(true)} className="login-form">
      <input type="hidden" name="next" value={params.get("next") ?? "/"} />
      <label htmlFor="passcode" className="sr-only">
        Passcode
      </label>
      <input
        id="passcode"
        name="passcode"
        type="password"
        autoComplete="current-password"
        placeholder="Passcode"
        required
        autoFocus
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? "login-error" : undefined}
      />
      <button type="submit" disabled={submitting}>
        {submitting ? "Checking…" : "Enter"}
      </button>
      {error && (
        <p id="login-error" role="alert" className="login-error">
          {error}
        </p>
      )}
    </form>
  );
}

export function LoginFormSkeleton() {
  return (
    <form className="login-form" aria-hidden>
      <input type="password" placeholder="Passcode" disabled />
      <button type="button" disabled>
        Enter
      </button>
    </form>
  );
}
