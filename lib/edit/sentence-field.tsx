"use client";

import { useRef, type ElementType } from "react";
import { useHomeEdit } from "./home-editing";

type PlainProps = {
  initial: string;
  /** The field's accessible name. */
  label: string;
  /** Keeps the words. False when they weren't kept: the field puts back what it had. */
  save: (typed: string) => Promise<boolean>;
  /** Shown while the field is empty. */
  placeholder?: string;
  as?: ElementType;
};

/**
 * One line of plain words, typed where it sits on the page. It keeps what is typed until the field is left (or Enter),
 * then saves it; the bar says so, and Publish puts it on the site. Breaks are made spaces. Esc puts back the words the
 * field had when it was entered. A save that fails puts them back too; the bar says why.
 */
export function PlainField({ initial, label, save, placeholder, as: Tag = "p" }: PlainProps) {
  const saved = useRef(initial);
  return (
    <Tag
      contentEditable="plaintext-only"
      suppressContentEditableWarning
      role="textbox"
      aria-label={label}
      data-placeholder={placeholder}
      onKeyDown={(event: React.KeyboardEvent<HTMLElement>) => {
        if (event.key !== "Enter" && event.key !== "Escape") return;
        event.preventDefault();
        if (event.key === "Escape") event.currentTarget.textContent = saved.current;
        event.currentTarget.blur();
      }}
      onBlur={async (event: React.FocusEvent<HTMLElement>) => {
        const field = event.currentTarget;
        const typed = (field.textContent ?? "").replace(/\s+/g, " ").trim();
        const before = saved.current;
        if (typed === before) return;
        saved.current = typed;
        if (await save(typed)) return;
        saved.current = before;
        field.textContent = before;
      }}
    >
      {initial}
    </Tag>
  );
}

/** The home sentence on /edit, saved into the home draft. */
export function SentenceField({ initial }: { initial: string }) {
  const edit = useHomeEdit();
  return <PlainField initial={initial} label="Home sentence" save={async (sentence) => (await edit({ sentence })) !== null} />;
}
