"use client";

import { useEffect, useId, useRef, type FormEvent } from "react";
import { CommandGlyph, ErrorGlyph, ShiftGlyph } from "../icons";
import { useKeyboardLook, useReturnFocus } from "./keys";

type Props = {
  onSubmit: (password: string) => void;
  onClose: () => void;
  waiting?: boolean;
  error?: string;
};

/** The name the one password is filed under in a password manager. The server never reads it. */
export const SIGN_IN_NAME = "editor";

// The sign-in dialog is open while it is mounted. Cancel, Esc and a press on the backdrop all call onClose,
// and the typed password goes with the field, on purpose.
export function SignInDialog({ onSubmit, onClose, waiting = false, error }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const field = useRef<HTMLInputElement>(null);
  const pressOnBackdrop = useRef(false);
  const heading = useId();
  const problem = useId();
  useKeyboardLook();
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
      onPointerDown={(event) => {
        pressOnBackdrop.current = event.target === event.currentTarget;
      }}
      onClick={(event) => {
        // Only a press that started and ended on the backdrop closes it, not a drag out of the form.
        if (pressOnBackdrop.current && event.target === event.currentTarget) onClose();
        pressOnBackdrop.current = false;
      }}
    >
      <form onSubmit={submit}>
        <header>
          <h2 id={heading}>Enter Content Manager</h2>
          <span className="editor-keys">
            <span aria-hidden="true">
              <CommandGlyph />
              <ShiftGlyph />E
            </span>
            <span>⌘ ⇧ E</span>
          </span>
        </header>
        {/* A password manager files a password under a site and a name, and many offer nothing to a form with no name
            field (Bernardo, Dec 27, 2026: his Mac's would not fill this one). So the form has one, always the same, that
            nobody sees or tabs to. */}
        <input type="text" name="username" autoComplete="username" value={SIGN_IN_NAME} readOnly hidden tabIndex={-1} aria-hidden="true" />
        {/* The placeholder is the only label on screen (Bernardo, Dec 16, 2026); aria-label keeps the name once something is typed. */}
        <input
          ref={field}
          type="password"
          name="password"
          aria-label="Password"
          placeholder="Password"
          autoComplete="current-password"
          readOnly={waiting}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? problem : undefined}
        />
        {error && (
          <p id={problem} role="alert" className="editor-error">
            <ErrorGlyph />
            {error}
          </p>
        )}
        {/* aria-disabled, not disabled, so focus stays on the button. A separate status says "Checking…" and is empty otherwise. */}
        <button type="submit" className="editor-btn editor-fill" aria-disabled={waiting || undefined}>
          <span className="editor-label">{waiting ? "Checking…" : "Start editing"}</span>
        </button>
        <button type="button" className="editor-btn editor-line" onClick={onClose}>
          <span className="editor-label">Cancel</span>
        </button>
        <p role="status" className="editor-status">
          {waiting ? "Checking…" : ""}
        </p>
      </form>
    </dialog>
  );
}
