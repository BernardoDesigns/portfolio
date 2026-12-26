"use client";

import { useEffect, useId, useRef, useState } from "react";
import { MAX_LABELS, cleanLabel, hasLabel, labelsProblem, toggleLabel, withoutLabel } from "../content/labels";
import { CrossGlyph } from "../../components/icons";
import { onEscape, onTabOut, trapTab, useReturnFocus } from "../../components/editor/keys";

type Props = {
  /** The study's labels, in the order they show. */
  value: readonly string[];
  /** The labels other studies carry, offered to tick. */
  known: readonly string[];
  onChange: (labels: string[]) => void;
  onClose: () => void;
  /** Keeps a new label for every picker, ticked on no study. Answers with the label as it is kept. Left out, a new label is ticked on this study instead, since nothing else would keep it. */
  onAdd?: (label: string) => Promise<{ ok: true; label: string } | { ok: false; error: string }>;
  /** The titles of the other studies that carry a label: what deleting it changes, said before it is done. */
  carriers?: (label: string) => string[];
  /** Deletes the label from every other study, on the site at once. Left out, no label has an x. */
  onDelete?: (label: string) => Promise<{ ok: true } | { ok: false; error: string }>;
};

/**
 * What the picker asks before a label is deleted (Bernardo, Dec 26, 2026): which studies lose it on the live site at
 * once, and that the one on screen loses it with its own Publish.
 */
export function deleteQuestion(label: string, others: readonly string[], here: boolean): string {
  const names = others.length > 3 ? `${others.slice(0, 3).join(", ")} and ${others.length - 3} more` : others.join(", ");
  const elsewhere = others.length
    ? `It comes off ${others.length === 1 ? "1 other study" : `${others.length} other studies`} on the live site right away: ${names}.`
    : "No other study carries it.";
  const onThis = here ? " On this study it goes with your next Publish." : "";
  return `Delete the label "${label}"? ${elsewhere}${onThis} This can't be undone.`;
}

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
 * there is, and a field for a new one. A tick lands on the study at once. A new label joins the list unticked (his
 * call, Dec 26, 2026): typing one names it, ticking it puts it on this study. The picker stays open for the next.
 */
export function LabelPicker({ value, known, onChange, onClose, carriers, onDelete, onAdd }: Props) {
  const heading = useId();
  // The label being deleted: asked about first, then under way.
  const [ask, setAsk] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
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
  // Back from the question, the caret is in the field again, as when the picker opened.
  const asked = useRef(false);
  useEffect(() => {
    if (asked.current && ask === null) box.current?.querySelector<HTMLElement>('input[type="text"]')?.focus();
    asked.current = ask !== null;
  }, [ask]);

  const full = value.length >= MAX_LABELS;

  const keep = (next: string[]) => {
    const why = labelsProblem(next);
    setProblem(why);
    if (!why) onChange(next);
    return !why;
  };

  if (ask !== null) {
    const keepIt = () => (deleting ? undefined : setAsk(null));
    const remove = async () => {
      if (deleting) return;
      setDeleting(true);
      const result = await onDelete!(ask).catch(() => ({ ok: false as const, error: "Couldn't delete the label: the editor didn't answer. Try again." }));
      setDeleting(false);
      setAsk(null);
      if (!result.ok) return setProblem(result.error);
      setProblem(undefined);
      setOptions((all) => withoutLabel(all, ask));
      if (hasLabel(value, ask)) onChange(withoutLabel(value, ask));
    };
    return (
      <div
        ref={box}
        key="ask"
        role="alertdialog"
        aria-labelledby={heading}
        className="editor-surface editor-layer editor-popover editor-labels"
        onKeyDown={(event) => {
          onEscape(keepIt)(event);
          trapTab(event);
        }}
      >
        <div id={heading}>{deleting ? `Deleting "${ask}"…` : deleteQuestion(ask, carriers?.(ask) ?? [], hasLabel(value, ask))}</div>
        <div className="editor-group">
          <button type="button" className="editor-btn" autoFocus aria-disabled={deleting || undefined} onClick={keepIt}>
            Keep it
          </button>
          <button type="button" className="editor-btn" aria-disabled={deleting || undefined} onClick={() => void remove()}>
            Delete label
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      ref={box}
      key="pick"
      role="dialog"
      aria-labelledby={heading}
      className="editor-surface editor-layer editor-popover editor-labels"
      tabIndex={-1}
      onKeyDown={(event) => {
        onEscape(onClose)(event);
        // Tab walks the boxes and the field. Out of the last one, or back out of the first, it closes the picker.
        const stops = Array.from(event.currentTarget.querySelectorAll<HTMLElement>("input, button"));
        const at = stops.indexOf(event.target as HTMLElement);
        if (event.key === "Tab" && (event.shiftKey ? at <= 0 : at === stops.length - 1)) onTabOut(onClose)(event);
      }}
    >
      {/* Not a heading or a paragraph: inside the case study header those take the study's own type. */}
      <div id={heading} className="editor-labels-title">Labels</div>
      {options.map((label) => {
        const on = hasLabel(value, label);
        const row = (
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
        if (!onDelete) return row;
        // The x after a label deletes it for good, from every study, after a question. A small bare x: on the canvas a
        // button would wear the study's outline.
        return (
          <div key={label.toLowerCase()} className="editor-group">
            {row}
            <button type="button" className="editor-btn" aria-label={`Delete the label ${label}`} title="Delete this label" onClick={() => setAsk(label)}>
              <CrossGlyph />
            </button>
          </div>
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
            // One already in the list stays as it is there, ticked or not.
            const listed = options.find((each) => each.toLowerCase() === label.toLowerCase());
            if (listed) return setTyped("");
            if (!onAdd) {
              if (!keep([...value, label])) return;
              setOptions((all) => [...all, label]);
              return setTyped("");
            }
            const why = labelsProblem([label]);
            if (why) return setProblem(why);
            // In the list at once, unticked; if it can't be kept, it leaves again and the words stay in the field.
            setOptions((all) => [...all, label]);
            setTyped("");
            void onAdd(label)
              .catch(() => ({ ok: false as const, error: "Couldn't keep the label: the editor didn't answer. Try again." }))
              .then((result) => {
                if (result.ok) return setOptions((all) => all.map((each) => (each === label ? result.label : each)));
                setOptions((all) => all.filter((each) => each !== label));
                setTyped((now) => now || label);
                setProblem(result.error);
              });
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
