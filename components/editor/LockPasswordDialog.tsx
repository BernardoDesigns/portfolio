"use client";

import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { ErrorGlyph } from "../icons";
import { useKeyboardLook, useReturnFocus } from "./keys";

/** The shortest password for hidden pages. */
export const LOCK_PASSWORD_MIN = 8;
/** The dialog's name, the Page menu line's words without the dots (PageMenu's HIDDEN_PASSWORD holds the same). */
export const HIDDEN_PASSWORD_HEADING = "Set password for hidden pages";

type Props = {
  // A lock asked for it, and setting it locks that study. Left out, the dialog was opened from the page menu.
  locking?: boolean;
  // A password is set already, so this one takes its place.
  replacing?: boolean;
  onSubmit: (password: string) => void;
  onClose: () => void;
  waiting?: boolean;
  error?: string;
};

// The one password that opens every locked study: asked for by the first lock, and changed from the page menu. The same
// dialog as sign-in, open while it is mounted. The password shows as it is typed, because it is made up here to be sent on.
export function LockPasswordDialog({ locking = false, replacing = false, onSubmit, onClose, waiting = false, error }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const field = useRef<HTMLInputElement>(null);
  const pressOnBackdrop = useRef(false);
  const [short, setShort] = useState(false);
  const heading = useId();
  const about = useId();
  const problem = useId();
  useKeyboardLook();
  useReturnFocus();

  useEffect(() => {
    const open = dialog.current!;
    open.showModal();
    field.current?.focus();
    return () => open.close();
  }, []);

  const wrong = short ? `Use at least ${LOCK_PASSWORD_MIN} characters.` : error;
  useEffect(() => {
    if (wrong) field.current?.focus();
  }, [wrong]);

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (waiting) return;
    const password = String(new FormData(event.currentTarget).get("password"));
    setShort(password.length < LOCK_PASSWORD_MIN);
    if (password.length >= LOCK_PASSWORD_MIN) onSubmit(password);
  };

  return (
    <dialog
      ref={dialog}
      className="editor-dialog"
      aria-labelledby={heading}
      aria-describedby={about}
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
          <h2 id={heading}>{HIDDEN_PASSWORD_HEADING}</h2>
        </header>
        <p id={about} className="editor-about">
          {replacing
            ? "One password opens every hidden page: the case studies you lock and the photography page. A new one replaces the old one right away, and anyone let in before has to enter it."
            : "One password opens every hidden page: the case studies you lock and the photography page. You send it along with the link."}
        </p>
        <input
          ref={field}
          type="text"
          name="password"
          aria-label="New password"
          placeholder="New password"
          autoComplete="off"
          autoCapitalize="off"
          spellCheck={false}
          readOnly={waiting}
          aria-invalid={wrong ? true : undefined}
          aria-describedby={wrong ? problem : undefined}
          onChange={() => setShort(false)}
        />
        {wrong && (
          <p id={problem} role="alert" className="editor-error">
            <ErrorGlyph />
            {wrong}
          </p>
        )}
        <button type="submit" className="editor-btn editor-fill" aria-disabled={waiting || undefined}>
          <span className="editor-label">{waiting ? "Saving…" : locking ? "Lock study" : "Save password"}</span>
        </button>
        <button type="button" className="editor-btn editor-line" onClick={onClose}>
          <span className="editor-label">Cancel</span>
        </button>
        <p role="status" className="editor-status">
          {waiting ? "Saving…" : ""}
        </p>
      </form>
    </dialog>
  );
}
