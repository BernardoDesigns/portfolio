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

// The sign-in dialog is open while it is mounted. Esc, a press on the backdrop and a press on the key hint all call onClose,
// and the typed password goes with the field, on purpose.
export function SignInDialog({ onSubmit, onClose, waiting = false, error }: Props) {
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
          {/* The shortcut that opened this also closes it, and so does a press on its hint: a phone has no Esc. */}
          <button type="button" className="editor-keys" onClick={onClose}>
            <span aria-hidden="true">
              <CommandGlyph />
              <ShiftGlyph />E
            </span>
            <span>Close, ⌘ ⇧ E</span>
          </button>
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
        <p role="status" className="editor-status">
          {waiting ? "Checking…" : ""}
        </p>
        <p className="editor-way-out">
          You stay on this case study. <span>Esc closes</span>
          <span>A tap on the keys above closes</span> this and nothing changes.
        </p>
      </form>
    </dialog>
  );
}
