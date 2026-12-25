"use client";

import { useEffect, useId, useRef, useState } from "react";
import { MAX_LABELS, cleanLabel, hasLabel, labelsProblem, toggleLabel } from "../content/labels";
import { onEscape, onTabOut, useReturnFocus } from "../../components/editor/keys";

type Props = {
  /** The study's labels, in the order they show. */
  value: readonly string[];
  /** The labels other studies carry, offered to tick. */
  known: readonly string[];
  onChange: (labels: string[]) => void;
  onClose: () => void;
};

// The slot the picker hangs under, and the button that opens it.
const SLOT = ".editor-label-slot";

// The page around a frame's document (the canvas iframe's host), where it can be reached; none for a top-level page.
const around = (doc: Document) => {
  try {
    const host = doc.defaultView?.frameElement?.ownerDocument;
    return host && host !== doc ? host : null;
  } catch {
    return null;
  }
};

/**
 * The label picker (Bernardo, Dec 25, 2026), hung under the study's labels on the canvas: a box to tick for every label
 * in use, and a field for a new one. A tick or an Enter lands on the study at once; the picker stays open for the next.
 */
export function LabelPicker({ value, known, onChange, onClose }: Props) {
  const heading = useId();
  const box = useRef<HTMLDivElement>(null);
  const [typed, setTyped] = useState("");
  // The list as it opened, the study's own first, then what is typed here: a label stays in it for as long as the picker
  // is open, unticked too, and no row moves under the pointer.
  const [options, setOptions] = useState(() => [...value, ...known].filter((label, at, all) => !hasLabel(all.slice(0, at), label)));
  const [problem, setProblem] = useState<string>();
  useReturnFocus({ opener: () => box.current?.closest(SLOT)?.querySelector("button") });

  // A press outside the picker and its slot closes it. In the canvas iframe the bar is in the page around it.
  const close = useRef(onClose);
  useEffect(() => void (close.current = onClose));
  useEffect(() => {
    const doc = box.current!.ownerDocument;
    const docs = new Set([doc, around(doc)].filter((each): each is Document => !!each));
    const away = (event: PointerEvent) => {
      const slot = box.current?.closest(SLOT) ?? box.current;
      if (!slot?.contains(event.target as Node)) close.current();
    };
    for (const each of docs) each.addEventListener("pointerdown", away);
    return () => {
      for (const each of docs) each.removeEventListener("pointerdown", away);
    };
  }, []);
  useEffect(() => box.current!.querySelector<HTMLElement>("input")?.focus(), []);

  const full = value.length >= MAX_LABELS;

  const keep = (next: string[]) => {
    const why = labelsProblem(next);
    setProblem(why);
    if (!why) onChange(next);
    return !why;
  };

  return (
    <div
      ref={box}
      role="dialog"
      aria-labelledby={heading}
      className="editor-surface editor-layer editor-popover editor-labels"
      tabIndex={-1}
      onKeyDown={(event) => {
        onEscape(onClose)(event);
        // Tab walks the boxes and the field. Out of the last one, or back out of the first, it closes the picker.
        const stops = Array.from(event.currentTarget.querySelectorAll<HTMLElement>("input"));
        const at = stops.indexOf(event.target as HTMLElement);
        if (event.key === "Tab" && (event.shiftKey ? at <= 0 : at === stops.length - 1)) onTabOut(onClose)(event);
      }}
    >
      {/* Not a heading or a paragraph: inside the case study header those take the study's own type. */}
      <div id={heading} className="editor-labels-title">Labels</div>
      {options.map((label) => {
        const on = hasLabel(value, label);
        return (
          <label key={label.toLowerCase()} aria-disabled={!on && full ? true : undefined}>
            <input
              type="checkbox"
              checked={on}
              aria-disabled={!on && full ? true : undefined}
              onChange={() => {
                if (!on && full) return setProblem(`Keep it to ${MAX_LABELS} labels.`);
                keep(toggleLabel(value, label));
              }}
            />
            {label}
          </label>
        );
      })}
      <label>
        New label
        <input
          type="text"
          placeholder="Type it, then Enter"
          autoComplete="off"
          value={typed}
          aria-invalid={problem ? true : undefined}
          aria-describedby={`${heading}-note`}
          onChange={(event) => {
            setTyped(event.target.value);
            setProblem(undefined);
          }}
          onKeyDown={(event) => {
            if (event.key !== "Enter") return;
            event.preventDefault();
            const label = cleanLabel(typed);
            if (!label) return;
            // One already in the list is ticked, in the spelling it has there.
            const listed = options.find((each) => each.toLowerCase() === label.toLowerCase());
            if (listed && hasLabel(value, listed)) return setTyped("");
            if (!keep([...value, listed ?? label])) return;
            if (!listed) setOptions((all) => [...all, label]);
            setTyped("");
          }}
        />
      </label>
      {problem ? (
        <div id={`${heading}-note`} role="alert">{problem}</div>
      ) : (
        <div id={`${heading}-note`}>Shown over the study&apos;s eyebrow and in its index preview.</div>
      )}
    </div>
  );
}
