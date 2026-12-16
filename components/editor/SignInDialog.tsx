"use client";

import { useEffect, useId, useRef, type FormEvent } from "react";
import { CommandGlyph, ErrorGlyph, ShiftGlyph } from "../icons";
import { useReturnFocus } from "./keys";

type Props = {
  onSubmit: (password: string) => void;
  onClose: () => void;
  waiting?: boolean;
  error?: string;
  /** Where the person stays when they close it, as the closing line says it. */
  place?: string;
};

// The sign-in dialog is open while it is mounted. Esc and a press on the backdrop both call onClose,
// and the typed password goes with the field, on purpose. A touch screen has no Esc, so it gets Cancel and its own
// closing line. Both versions are in the markup and the stylesheet shows one, so nothing flickers on load.
export function SignInDialog({ onSubmit, onClose, waiting = false, error, place = "this case study" }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const field = useRef<HTMLInputElement>(null);
  const pressOnBackdrop = useRef(false);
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
            placeholder="Password"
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
        {/* aria-disabled, not disabled, so focus stays on the button. A separate status says "Checking…" and is empty otherwise. */}
        <button type="submit" className="editor-btn editor-fill" aria-disabled={waiting || undefined}>
          <span className="editor-label">{waiting ? "Checking…" : "Start editing"}</span>
        </button>
        <button type="button" className="editor-btn editor-line editor-on-touch" onClick={onClose}>
          Cancel
        </button>
        <p role="status" className="editor-status">
          {waiting ? "Checking…" : ""}
        </p>
        <p className="editor-on-pointer">{`You stay on ${place}. Esc closes this and nothing changes.`}</p>
        <p className="editor-on-touch">{`You stay on ${place}. Cancel closes this and nothing changes.`}</p>
      </form>
    </dialog>
  );
}
