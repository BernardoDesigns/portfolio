"use client";

import type { Editor } from "@tiptap/core";
import { useState } from "react";
import { isSafeHref } from "../content/urls";

/**
 * Links the selection, or the link the caret is in. With nothing selected and no link there, the address goes in as
 * its own linked text, so Set link always shows something.
 */
export function setHref(editor: Editor, href: string) {
  const chain = editor.chain().focus();
  if (editor.state.selection.empty && !editor.isActive("link")) {
    chain.insertContent({ type: "text", text: href, marks: [{ type: "link", attrs: { href } }] }).run();
  } else {
    chain.extendMarkRange("link").setLink({ href }).run();
  }
}

/**
 * The address as it is stored. One typed the way people say it gets what it left out (Bernardo, Dec 29, 2026, on a
 * phone: "www.github.com/bernardodesigns" was refused, and Set link looked dead): a site's name gets https://, an email
 * address mailto:. Anything else is handed back as typed, for `isSafeHref` to take or refuse.
 */
export function asHref(typed: string): string {
  const value = typed.trim();
  if (value === "" || isSafeHref(value) || /\s/.test(value)) return value;
  if (/^[^@/?#:]+@[^@/?#:]+\.[a-z]{2,}$/i.test(value)) return `mailto:${value}`;
  // A name with a dot and letters at its end, then maybe a port, a path, a query or a fragment.
  if (/^([a-z0-9-]+\.)+[a-z]{2,}(:\d+)?([/?#].*)?$/i.test(value)) return `https://${value}`;
  return value;
}

/** The address for a link: http(s), mailto or a path on this site. Anything else is refused in words. */
export function LinkLayer({ initial, onDone, onRemove }: { initial: string; onDone: (href: string | null) => void; onRemove?: () => void }) {
  const [href, setHref] = useState(initial);
  const value = asHref(href);
  const bad = value !== "" && !isSafeHref(value);
  return (
    <form
      className="editor-layer editor-surface"
      // The bar's wrapper cancels mousedown to keep the canvas selection; the field needs it to take focus.
      onMouseDown={(event) => event.stopPropagation()}
      onKeyDown={(event) => {
        if (event.key !== "Escape") return;
        event.stopPropagation();
        onDone(null);
      }}
      onSubmit={(event) => {
        event.preventDefault();
        if (!bad) onDone(value || null);
      }}
    >
      <label>
        Link address
        <input className="editor-input" autoFocus inputMode="url" autoCapitalize="off" autoCorrect="off" spellCheck={false} placeholder="https://example.com" value={href} onChange={(event) => setHref(event.target.value)} aria-invalid={bad || undefined} aria-describedby={bad ? "link-problem" : undefined} />
      </label>
      {bad ? <p id="link-problem" role="alert">Use an http or https address, a mailto: address, or a path on this site.</p> : null}
      <button type="submit" className="editor-btn">Set link</button>
      {onRemove ? (
        <button type="button" className="editor-btn" onClick={onRemove}>
          Remove link
        </button>
      ) : null}
      <button type="button" className="editor-btn" onClick={() => onDone(null)}>
        Cancel
      </button>
    </form>
  );
}
