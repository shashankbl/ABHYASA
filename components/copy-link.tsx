"use client";

import { useState } from "react";

/** Copies the current page's address. */
export function CopyLink() {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard blocked (for example on plain http): leave the label as is.
    }
  }

  return (
    <button type="button" className="link-button copy-link" onClick={copy} aria-live="polite">
      {copied ? "Copied" : "Copy link"}
    </button>
  );
}
