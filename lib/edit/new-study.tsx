"use client";

import { useState } from "react";
import { createStudy } from "./studies";

/** Bare until site styles it: asks for a title, makes the hidden draft, opens it in the editor. */
export function NewStudy() {
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  return (
    <form
      action={async (form) => {
        setBusy(true);
        const result = await createStudy(String(form.get("title") ?? "")).catch(() => ({ ok: false as const, error: "Couldn't make it. Try again." }));
        if (result.ok) return window.location.assign(result.to);
        setBusy(false);
        setError(result.error);
      }}
    >
      <label>
        Title <input name="title" required autoComplete="off" aria-describedby={error ? "new-study-error" : undefined} />
      </label>
      <button type="submit" disabled={busy}>
        New case study
      </button>
      {error && (
        <p id="new-study-error" role="alert">
          {error}
        </p>
      )}
    </form>
  );
}
