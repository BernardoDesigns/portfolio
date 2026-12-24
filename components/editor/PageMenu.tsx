"use client";

import { useId, useRef, useState } from "react";
import { arrowFocus, onEscape, onTabOut, pageButton, trapTab, useReturnFocus } from "./keys";

export type PageMenuItem = "preview" | "duplicate" | "history" | "settings" | "all" | "exit";
// The two items that swap the menu for a question.
type Ask = "delete" | "discard";

// The items with a prop of their own: the two questions, and Unpublish and the password, each there only when its prop is.
type Own = Ask | "unpublish" | "password";

// The items in three groups, a 1px divider between each.
const GROUPS: [PageMenuItem | Own, string][][] = [
  [["preview", "Preview"], ["duplicate", "Duplicate case study"], ["history", "History"], ["settings", "Settings (slug, hidden, order)"]],
  [["password", "Password for locked studies…"]],
  [["all", "All case studies"], ["exit", "Exit edit mode"]],
  [["discard", "Discard draft…"], ["unpublish", "Unpublish"], ["delete", "Delete case study…"]],
];

type Props = {
  title: string;
  onAction: (item: PageMenuItem) => void;
  // Not needed on a page that doesn't show Delete (`only`).
  onDelete?: () => void;
  // Fired from the discard question's second button only.
  onDiscard?: () => void;
  // False when there is no draft to discard: the item is disabled and does not open the question.
  // Default: whether `onDiscard` is passed, so Discard draft… reads disabled until it is.
  canDiscard?: boolean;
  // Takes the study off the site and back to a draft. The item shows only when this is passed (a study that is live and
  // shown). It asks nothing here: the caller does what follows.
  onUnpublish?: () => void;
  // Opens the dialog that sets the password for locked studies. The item shows only when this is passed (home's index).
  onPassword?: () => void;
  // Items that are disabled: aria-disabled, still reached by the arrow keys, and pressing one fires nothing.
  disabledItems?: PageMenuItem[];
  // The items this page has, in the menu's own order: home and Photography have Exit and Discard alone. Left out, all of them.
  // A group with nothing left draws no divider.
  only?: (PageMenuItem | Own)[];
  onClose: () => void;
  // The key that leaves edit mode, said after Exit edit mode. Empty says none.
  exitHint?: string;
  // Opens on the delete question, or on the discard question when it is "discard".
  startConfirming?: boolean | "discard";
};

// The page menu, anchored under the bar. Delete and Discard draft swap it in place for a question in words.
// "back" is the menu again after a question, with focus on the item that asked it.
export function PageMenu({ title, onAction, onDelete, onDiscard, canDiscard = onDiscard !== undefined, onUnpublish, onPassword, disabledItems = [], only, onClose, exitHint = "Esc", startConfirming = false }: Props) {
  const [ask, setAsk] = useState<Ask | null>(startConfirming === "discard" ? "discard" : startConfirming ? "delete" : null);
  const [back, setBack] = useState<Ask | null>(null);
  const question = useId();
  const box = useRef<HTMLDivElement>(null);
  // Page opened it, though a pointer press may have left focus on the body (Safari): name Page, not what was focused.
  useReturnFocus({ opener: () => pageButton(box.current) });

  if (ask) {
    const [words, yes, fire] =
      ask === "delete"
        ? [`Delete "${title}"? This cannot be undone.`, "Delete case study", onDelete]
        : [`Discard the draft of "${title}"? Your unpublished changes will be lost.`, "Discard draft", onDiscard];
    const keep = () => (setBack(ask), setAsk(null));
    return (
      <div
        ref={box}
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

  const groups = GROUPS.map((group) => group.filter(([id]) => (id !== "unpublish" || onUnpublish) && (id !== "password" || onPassword) && (!only || only.includes(id)))).filter((group) => group.length);
  const first = groups[0]?.[0][0];

  // Focus enters on the first item (or the one that asked, coming back) and the arrows move it. Tab leaves and closes the
  // menu, so nothing is left open behind the person, and focus moves on from Page. The items are not Tab stops themselves.
  // Enter fires an item as it goes down and Space as it comes up, each once, and the key is spent here: an item that closes
  // the menu sends focus back to Page, which must not get the rest of the press.
  return (
    <div
      ref={box}
      key="menu"
      role="menu"
      aria-label="Page menu"
      className="editor-surface editor-layer editor-menu"
      onKeyDown={(event) => {
        onEscape(onClose)(event);
        arrowFocus(event, '[role="menuitem"]');
        onTabOut(onClose)(event);
        // Space goes down natively, so the item shows its held look; its keyup is the one that fires.
        if (event.key !== "Enter") return;
        event.preventDefault();
        if (!event.repeat) (event.target as HTMLElement).click();
      }}
      onKeyUp={(event) => {
        if (event.key !== " ") return;
        event.preventDefault();
        (event.target as HTMLElement).click();
      }}
    >
      {groups.map((group, at) => [
        at > 0 && <hr key={`rule-${at}`} />,
        ...group.map(([id, label]) => {
          const asks = id === "delete" || id === "discard";
          const off = id === "discard" ? !canDiscard : !asks && id !== "unpublish" && id !== "password" && disabledItems.includes(id);
          return (
            <button
              key={id}
              type="button"
              role="menuitem"
              tabIndex={-1}
              className="editor-btn"
              aria-disabled={off || undefined}
              autoFocus={back ? back === id : id === first}
              onClick={off ? undefined : () => (asks ? setAsk(id) : id === "unpublish" ? onUnpublish?.() : id === "password" ? onPassword?.() : onAction(id))}
            >
              {id === "exit" && exitHint ? `${label} · ${exitHint}` : label}
            </button>
          );
        }),
      ])}
    </div>
  );
}
