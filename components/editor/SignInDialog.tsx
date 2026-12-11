"use client";

import { useEffect, useId, useRef, type FormEvent } from "react";
import { CommandGlyph, ErrorGlyph, ShiftGlyph } from "../icons";
import { useReturnFocus } from "./keys";

type Props = {
  onSubmit: (password: string) => void;
  onClose: () => void;
  waiting?: boolean;
  error?: string;
};

// The sign-in dialog is open while it is mounted. Esc and a press on the backdrop both call onClose,
// and the typed password goes with the field, on purpose.
export function SignInDialog({ onSubmit, onClose, waiting = false, error }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const field = useRef<HTMLInputElement>(null);
  const heading = useId();
  const problem = useId();
  useReturnFocus();

  useEffect(() => {
    const open = dialog.current!;
    open.showModal();
    field.current?.focus();
    return () => open.close();
  }, []);

  // A wrong password puts the person back in the field.
  useEffect(() => {
    if (error) field.current?.focus();
  }, [error]);

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!waiting) onSubmit(String(new FormData(event.currentTarget).get("password")));
  };

  return (
    <dialog
      ref={dialog}
      className="editor-dialog"
      aria-labelledby={heading}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <form onSubmit={submit}>
        <header>
          <h2 id={heading}>Edit mode</h2>
          <span className="editor-keys">
            <span aria-hidden="true">
              <CommandGlyph />
              <ShiftGlyph />E
            </span>
            <span>⌘ ⇧ E</span>
          </span>
        </header>
        <label>
          Password
          <input
            ref={field}
            type="password"
            name="password"
            autoComplete="current-password"
            readOnly={waiting}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? problem : undefined}
          />
        </label>
        {error && (
          <p id={problem} role="alert" className="editor-error">
            <ErrorGlyph />
            {error}
          </p>
        )}
        {/* aria-disabled, not disabled, so focus stays on the button and the live region can say "Checking…". */}
        <button type="submit" className="editor-btn editor-fill" aria-disabled={waiting || undefined} aria-live="polite">
          {waiting ? "Checking…" : "Start editing"}
        </button>
        <p>You stay on this case study. Esc closes this and nothing changes.</p>
      </form>
    </dialog>
  );
}
