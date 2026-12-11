"use client";

import { useId, useState } from "react";
import { arrowFocus, onEscape, trapTab, useReturnFocus } from "./keys";

export type PageMenuItem = "preview" | "duplicate" | "history" | "settings" | "all" | "exit";
// The two items that swap the menu for a question.
type Ask = "delete" | "discard";

// The items in three groups, a 1px divider between each.
const GROUPS: [PageMenuItem | Ask, string][][] = [
  [["preview", "Preview"], ["duplicate", "Duplicate case study"], ["history", "History"], ["settings", "Settings (slug, hidden, order)"]],
  [["all", "All case studies"], ["exit", "Exit edit mode · Esc"]],
  [["discard", "Discard draft…"], ["delete", "Delete case study…"]],
];

type Props = {
  title: string;
  onAction: (item: PageMenuItem) => void;
  onDelete: () => void;
  // Fired from the discard question's second button only.
  onDiscard?: () => void;
  // False when there is no draft to discard: the item is disabled and does not open the question.
  // Default: whether `onDiscard` is passed, so Discard draft… reads disabled until it is.
  canDiscard?: boolean;
  // Items that are disabled: aria-disabled, still reached by the arrow keys, and pressing one fires nothing.
  disabledItems?: PageMenuItem[];
  onClose: () => void;
  // Opens on the delete question, or on the discard question when it is "discard".
  startConfirming?: boolean | "discard";
};

// The page menu, anchored under the bar. Delete and Discard draft swap it in place for a question in words.
// "back" is the menu again after a question, with focus on the item that asked it.
export function PageMenu({ title, onAction, onDelete, onDiscard, canDiscard = onDiscard !== undefined, disabledItems = [], onClose, startConfirming = false }: Props) {
  const [ask, setAsk] = useState<Ask | null>(startConfirming === "discard" ? "discard" : startConfirming ? "delete" : null);
  const [back, setBack] = useState<Ask | null>(null);
  const question = useId();
  useReturnFocus();

  if (ask) {
    const [words, yes, fire] =
      ask === "delete"
        ? [`Delete "${title}"? This cannot be undone.`, "Delete case study", onDelete]
        : [`Discard the draft of "${title}"? Your unpublished changes will be lost.`, "Discard draft", onDiscard];
    const keep = () => (setBack(ask), setAsk(null));
    return (
      <div
        key="confirm"
        role="alertdialog"
        aria-labelledby={question}
        className="editor-surface editor-layer editor-menu"
        onKeyDown={(event) => {
          onEscape(keep)(event);
          // A dialog waiting for an answer keeps focus between its two buttons.
          trapTab(event);
        }}
      >
        <p id={question}>{words}</p>
        <div className="editor-group">
          <button type="button" className="editor-btn" autoFocus onClick={keep}>
            Keep it
          </button>
          <button type="button" className="editor-btn" onClick={() => fire?.()}>
            {yes}
          </button>
        </div>
      </div>
    );
  }

  // Focus enters on the first item (or the one that asked, coming back) and the arrows move it. Tab leaves and closes the
  // menu, so nothing is left open behind the person. The items are not Tab stops themselves.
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
      {GROUPS.map((group, at) => [
        at > 0 && <hr key={`rule-${at}`} />,
        ...group.map(([id, label]) => {
          const asks = id === "delete" || id === "discard";
          const off = id === "discard" ? !canDiscard : !asks && disabledItems.includes(id);
          return (
            <button
              key={id}
              type="button"
              role="menuitem"
              tabIndex={-1}
              className="editor-btn"
              aria-disabled={off || undefined}
              autoFocus={back ? back === id : id === "preview"}
              onClick={off ? undefined : () => (asks ? setAsk(id) : onAction(id))}
            >
              {label}
            </button>
          );
        }),
      ])}
    </div>
  );
}
