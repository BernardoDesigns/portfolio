"use client";

import { useId, useState } from "react";
import { arrowFocus, onEscape, trapTab, useReturnFocus } from "./keys";

export type PageMenuItem = "duplicate" | "history" | "settings" | "all" | "exit";

const ITEMS: [PageMenuItem, string][] = [
  ["duplicate", "Duplicate case study"],
  ["history", "History"],
  ["settings", "Settings (slug, hidden, order)"],
  ["all", "All case studies"],
];

type Props = {
  title: string;
  onAction: (item: PageMenuItem) => void;
  onDelete: () => void;
  onClose: () => void;
  startConfirming?: boolean;
};

// The page menu, anchored under the bar. Delete swaps it in place for a question in words.
// "returned" is the menu again after the question, with focus on Delete.
export function PageMenu({ title, onAction, onDelete, onClose, startConfirming = false }: Props) {
  const [view, setView] = useState<"menu" | "confirm" | "returned">(startConfirming ? "confirm" : "menu");
  const question = useId();
  useReturnFocus();

  if (view === "confirm") {
    return (
      <div
        key="confirm"
        role="alertdialog"
        aria-labelledby={question}
        className="editor-surface editor-layer editor-menu"
        onKeyDown={(event) => {
          onEscape(() => setView("returned"))(event);
          // A dialog waiting for an answer keeps focus between its two buttons.
          trapTab(event);
        }}
      >
        <p id={question}>{`Delete "${title}"? This cannot be undone.`}</p>
        <div className="editor-group">
          <button type="button" className="editor-btn" autoFocus onClick={() => setView("returned")}>
            Keep it
          </button>
          <button type="button" className="editor-btn" onClick={onDelete}>
            Delete case study
          </button>
        </div>
      </div>
    );
  }

  // Focus enters on the first item (or Delete, coming back) and the arrows move it. Tab leaves and closes the menu,
  // so nothing is left open behind the person. The items are not Tab stops themselves.
  return (
    <div
      key="menu"
      role="menu"
      aria-label="Page menu"
      className="editor-surface editor-layer editor-menu"
      onKeyDown={(event) => {
        onEscape(onClose)(event);
        arrowFocus(event, '[role="menuitem"]');
        if (event.key === "Tab") onClose();
      }}
    >
      {ITEMS.map(([id, label], index) => (
        <button
          key={id}
          type="button"
          role="menuitem"
          tabIndex={-1}
          className="editor-btn"
          autoFocus={view === "menu" && index === 0}
          onClick={() => onAction(id)}
        >
          {label}
        </button>
      ))}
      <hr />
      <button
        type="button"
        role="menuitem"
        tabIndex={-1}
        className="editor-btn"
        autoFocus={view === "returned"}
        onClick={() => setView("confirm")}
      >
        Delete case study…
      </button>
      <button type="button" role="menuitem" tabIndex={-1} className="editor-btn" onClick={() => onAction("exit")}>
        Exit edit mode · Esc
      </button>
    </div>
  );
}
