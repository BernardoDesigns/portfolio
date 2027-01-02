"use client";

// Pointer menu, part 1: the tools sit right under the selected element (or above it), and the page tools live in one status
// chip parked at the bottom right. The signatures were agreed with the cms window, which wires them. Spec: docs/specs/pointer-menu.md.

import { Children, isValidElement, useEffect, useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import { ANNOUNCE, ElementTools, PageTools, Pill, PublishTool, STATUS } from "./tools";
import { PencilGlyph } from "../icons";
import { onEscape, useReturnFocus, useKeyboardLook } from "./keys";
import type { BarAction, Device, ElementToolsProps, Failed, SaveStatus } from "./types";
import { pagePlace, spanNow, TYPING, useStayInView, useTouchTyping } from "./viewport";

// A box in top-window coordinates (CSS pixels from the top left of the browser window, as getBoundingClientRect gives
// them in the top document). lib/puck adds the canvas iframe's own offset to the element's rect inside the iframe.
export type Box = { top: number; left: number; width: number; height: number };

// The tools for one selected element. Page tools are not here: they open from the StatusChip.
export type ElementMode = "text" | "image" | "block";

// The tool props (marks, activeMarks, canMoveUp, canMoveDown, disabled) are the old bar's own: ElementToolsProps.
export type PointerMenuProps = Omit<ElementToolsProps, "mode" | "onAction"> & {
  mode: ElementMode;
  // The selected element's box, or null when nothing is selected (the menu is folded). lib/puck sends a new box at most
  // once per frame while it changes: canvas scroll, window resize, the element's own size. The menu sits 8px under the
  // box, or 8px above it when there is no room below, left edges aligned, kept whole in the window, never over the box.
  anchor: Box | null;
  // A press in the top document outside the menu, the chip and any open layer. lib/puck answers by setting `anchor` to
  // null (folding the menu; edits are kept). Presses inside the canvas iframe never reach the kit: lib/puck treats a press
  // that hits no editable element the same way. A press on another element moves `anchor` to that element instead.
  onOutside: () => void;
  // The same actions as the old bar's text, image and block modes. Esc follows the kit's contract, layer first: while a
  // layer is open, Esc sends that layer's action ("settings", "link") here; with none open the parent folds the menu, as
  // for an outside press. There is no Done.
  onAction: (action: BarAction) => void;
  // Whether the settings popover is open. It hangs from the menu on the side away from the element.
  settingsOpen?: boolean;
  // A layer that hangs from the menu, on the side away from the element: the link layer, the settings popover.
  children?: ReactNode;
};

// The gap between the menu and its element, and the room it keeps from the window's edge.
const GAP = 8;
const EDGE = 8;
// A layer hangs 8px off the menu. With this much room on the menu's far side from the element, it stays there.
const LAYER_GAP = 8;
const LAYER_ROOM = 360;
// The room the page tools leave at the window's edge: the chip's own distance from it.
const PARK = 16;

// Folded when `anchor` is null. Its toolbar keeps its accessible name ("Text tools", "Image tools", "Block tools").
// It never takes focus: a press on it is held, so the element keeps the selection.
export function PointerMenu({ mode, anchor, onOutside, onAction, settingsOpen = false, children, ...tools }: PointerMenuProps) {
  const menu = useRef<HTMLDivElement>(null);
  // The last box, kept while the menu folds, so it folds where it stood.
  const [last, setLast] = useState(anchor);
  if (anchor && anchor !== last) setLast(anchor);

  // The toolbar's name is said when the menu opens or its mode changes, once. A fold says nothing.
  const name = anchor ? ANNOUNCE[mode] : "";
  const [lastName, setLastName] = useState(name);
  const [said, setSaid] = useState("");
  if (name !== lastName) {
    setLastName(name);
    setSaid(name);
  }

  // Script measures and places; CSS moves nothing else. Under the box when the menu fits there, else over it, else on the
  // side with more room, never moved to fit: it follows its element, partly out of view too. It also keeps off the chip.
  useLayoutEffect(() => {
    const box = menu.current;
    if (!box || !last) return;
    const place = () => {
      const [width, height] = [box.offsetWidth, box.offsetHeight];
      // The part of the window in view: less than the window while a phone's keyboard is up.
      const span = spanNow();
      const [right, bottom, roof] = [document.documentElement.clientWidth, span.floor, span.roof];
      // The parked thing: the page tools while they are up, else the dot.
      const chip = document.querySelector(".editor-chip-wrap[data-open] > .editor-bar, .editor-chip-wrap:not([data-open]) > .editor-chip")?.getBoundingClientRect();
      const left = Math.max(EDGE, Math.min(last.left, right - width - EDGE));
      const under = last.top + last.height + GAP;
      const over = last.top - GAP - height;
      const onChip = (top: number) =>
        !!chip && left < chip.right && left + width > chip.left && top < chip.bottom && top + height > chip.top;
      const fits = (top: number) => top >= roof + EDGE && top + height <= bottom - EDGE && !onChip(top);
      const below = fits(under) || (!fits(over) && bottom - under >= last.top - GAP - roof);
      // Pinned to the window, or laid on the page while a phone's keyboard is up (the stylesheet says which): on the
      // page its place is counted from the page's own corner.
      const [x, y] = pagePlace(getComputedStyle(box).position, window);
      box.style.left = `${left + x}px`;
      box.style.setProperty("--room", `${right - left - EDGE}px`);
      const top = below ? under : over;
      box.style.top = `${top + y}px`;
      box.dataset.side = below ? "under" : "over";
      // A layer hung from the menu gets the room it has and scrolls inside it, never past the window: on the menu's far
      // side from the element when it has LAYER_ROOM there, else on whichever side of the menu has more.
      const [roomUnder, roomOver] = [bottom - EDGE - (top + height + LAYER_GAP), top - LAYER_GAP - EDGE - roof];
      const [away, toward] = below ? [roomUnder, roomOver] : [roomOver, roomUnder];
      const layerUnder = away >= LAYER_ROOM || away >= toward ? below : !below;
      box.dataset.layer = layerUnder ? "under" : "over";
      box.style.setProperty("--room-y", `${Math.max(0, layerUnder ? roomUnder : roomOver)}px`);
    };
    place();
    const watch = new ResizeObserver(place);
    watch.observe(box);
    window.addEventListener("resize", place);
    // A phone's keyboard coming or going changes the part in view and says so only here.
    const view = window.visualViewport;
    view?.addEventListener("resize", place);
    view?.addEventListener("scroll", place);
    // Laid on the page, it is placed again when the page itself moves, and when the keyboard's mark comes or goes.
    window.addEventListener("scroll", place, { passive: true });
    const marked = new MutationObserver(place);
    marked.observe(document.documentElement, { attributes: true, attributeFilter: [TYPING] });
    return () => {
      watch.disconnect();
      marked.disconnect();
      window.removeEventListener("scroll", place);
      window.removeEventListener("resize", place);
      view?.removeEventListener("resize", place);
      view?.removeEventListener("scroll", place);
    };
  }, [last, mode]);

  const open = anchor !== null;
  useEffect(() => {
    if (!open) return;
    const press = (event: PointerEvent) => {
      const target = event.target as Element;
      if (!menu.current?.contains(target) && !target.closest(".editor-chip-wrap")) onOutside();
    };
    document.addEventListener("pointerdown", press);
    return () => document.removeEventListener("pointerdown", press);
  }, [open, onOutside]);

  // Esc closes the top layer only: a layer hung from the menu, otherwise the menu folds. The link layer counts only when it
  // renders an element, so an empty fragment or null from the cms window still lets Esc fold the menu.
  // The emoji layer says so itself (`emojiOpen`): Esc on the bar then closes it, and does not ask for a link.
  const layer = settingsOpen ? "settings" : tools.emojiOpen ? "emoji" : Children.toArray(children).some(isValidElement) ? "link" : null;
  return (
    <>
      {last && (
        <div
          ref={menu}
          className="editor-pointer"
          data-folded={open ? undefined : ""}
          onKeyDown={onEscape(layer ? () => onAction(layer) : onOutside)}
          // A press on the menu goes no further than a hold: focus stays on the element. A layer's own field keeps its press.
          onMouseDown={(event) => event.preventDefault()}
        >
          {/* The edit dot, parked (Bernardo, Dec 28, 2026): while an element is open the dot is here, at the head of
              its menu, and not on the mouse or on the element, where it covered small things. It takes no press and
              says nothing. Only for a hovering, fine pointer, as the mouse's dot is. */}
          <Pill label={ANNOUNCE[mode]} margin={EDGE} lead={<span className="editor-parked" aria-hidden="true"><PencilGlyph /></span>}>
            <ElementTools mode={mode} onAction={onAction} {...tools} />
          </Pill>
          {open && children}
        </div>
      )}
      <p className="sr-only" aria-live="polite">{said}</p>
    </>
  );
}

export type StatusChipProps = {
  // A press outside the bar leaves it and its layer up. Default: it folds them.
  pinned?: boolean;
  // The status words come from lib/puck. Publish says where the page stands while the bar is up; folded, the dot keeps the
  // words as its accessible name. Either way they stay for a reader, and a polite live region says a change once.
  status: SaveStatus;
  statusText?: string;
  publishing?: boolean;
  // A publish made on another page is still building, and these words say so ('Publishing "Atelier"'): the dot wears the
  // publishing ring and reads them after its own status. Nothing else changes: Publish, the status and the bar are this page's.
  following?: string;
  // What failed and waits for a retry. "publish": the button says Retry publish. "save": Not saved · Retry, which the status
  // "error" says on its own. Pressing it calls `onRetry`, or without one sends the action "publish" or "retry".
  failed?: Failed;
  onRetry?: (failed: Failed) => void;
  canPublish?: boolean;
  // The Publish button's words where a press publishes more than this page ("Publish with home"). Default: Publish.
  publishLabel?: string;
  // While a publish can still be stopped: the button says Stop, and a press on it calls this. `stopping`: it is on its way.
  onStop?: () => void;
  stopping?: boolean;
  canUndo?: boolean;
  canRedo?: boolean;
  device?: Device;
  // Whether the person opened the page tools from the folded dot. A click on the dot asks for the bar with
  // onAction("tools"); an outside press or Esc gives it back the same way, focus on the dot, whatever the page's state. The
  // bar comes up on its own only when something failed and waits for a retry, and then sees that retry through.
  // The toolbar keeps its accessible name, "Page tools".
  toolsOpen?: boolean;
  // Whether the page menu, which hangs above the bar, is open. It goes with the bar: folded with the menu open, the chip
  // asks for the menu to shut with onAction("page").
  pageOpen?: boolean;
  // The document the page is edited in, when it is an iframe's: a press there is an outside press too, and never reaches this
  // window.
  canvas?: Document;
  onAction: (action: BarAction | "tools") => void;
  // The page tools are Page alone, for a page with no previews and no undo or redo (home, Photography). Publish and the
  // status stay as they are.
  pageOnly?: boolean;
  // The whole site is locked to visitors: Page wears a small lock.
  siteLocked?: boolean;
  // The bar's tools in place of the page tools. Publish and the status stay as they are.
  pageTools?: ReactNode;
  // A layer that hangs above the bar: the page menu, the messages layer. Trouble (role alert) joins the bar as its own line.
  children?: ReactNode;
};

// Saving and Publishing stay on screen at least this long, so a quick one reads. Only the button waits, never the save or the
// publish. Published shows for its own time, then the bar folds.
export const STATE_MIN = 600;
export const DONE_HOLD = 1500;

type Shown = "publishing" | "saving" | "done" | Failed | "ready";
const isWaiting = (state: Shown) => state === "publishing" || state === "saving";

// The state the button draws: the page's own at once, unless what it shows now is a wait that hasn't had its time.
function useShown(now: Shown): Shown {
  const [shown, setShown] = useState(now);
  const since = useRef(0);
  if (now !== shown && !isWaiting(shown)) setShown(now);
  useEffect(() => void (since.current = Date.now()), [shown]);
  useEffect(() => {
    if (now === shown || !isWaiting(shown)) return;
    const wait = window.setTimeout(() => setShown(now), Math.max(0, STATE_MIN - (Date.now() - since.current)));
    return () => clearTimeout(wait);
  }, [now, shown]);
  return shown;
}

type ToolsProps = Omit<StatusChipProps, "statusText" | "toolsOpen" | "children" | "onAction" | "canvas" | "pinned"> & {
  chip: RefObject<HTMLButtonElement | null>;
  shown: Shown;
  // Opened from the dot, which hides as the bar comes up: focus moves into the bar.
  asked: boolean;
  onAction: (action: BarAction) => void;
};

// The page tools, where the dot was. Mounted only while up, so focus goes back to the dot as they fold.
function Tools({ chip, status, shown, onRetry, canPublish, publishLabel, onStop, stopping, asked, onAction, pageTools, ...page }: ToolsProps) {
  useReturnFocus({ opener: () => chip.current });
  useLayoutEffect(() => {
    // The first control that is drawn: on a phone the previews are left out, and one with no box can't take focus.
    if (asked) [...(chip.current?.closest(".editor-chip-wrap")?.querySelectorAll<HTMLElement>(".editor-bar .editor-btn") ?? [])].find((control) => control.getClientRects().length)?.focus();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
      <Pill
        label={ANNOUNCE.page}
        margin={PARK}
        end={
          <PublishTool
            status={status}
            publishing={shown === "publishing"}
            saving={shown === "saving"}
            done={shown === "done"}
            failed={shown === "publish" || shown === "save" ? shown : undefined}
            onRetry={onRetry ?? ((failed) => onAction(failed === "publish" ? "publish" : "retry"))}
            canPublish={canPublish}
            publishLabel={publishLabel}
            onStop={onStop}
            stopping={stopping && shown === "publishing"}
            onAction={onAction}
          />
        }
      >
        {pageTools ?? <PageTools onAction={onAction} {...page} />}
      </Pill>
  );
}

// The folded bar's one signal: Marking pink when Publish is pink, so there are changes to publish. Else it is the pill's type
// color: a ring saves, a dashed ring publishes (whatever the status), and a solid dot has nothing to publish.
const dotShape = ({ status, publishing, canPublish = true }: Pick<StatusChipProps, "status" | "publishing" | "canPublish">) =>
  publishing ? "dashed" : status === "saving" ? "ring" : canPublish && (status === "saved" || status === "unpublished") ? "ready" : "solid";

// Parked 16px from the bottom right of the window, the only parked thing on the page: a 44px dot, or the page tools in its
// place. A normal Tab stop, last in the chrome.
export function StatusChip({ statusText, toolsOpen = false, onAction, children, canvas, pinned = false, following, ...tools }: StatusChipProps) {
  const chip = useRef<HTMLButtonElement>(null);
  const wrap = useRef<HTMLDivElement>(null);
  useStayInView(wrap);
  useTouchTyping(canvas);
  useKeyboardLook(canvas);
  const { status, publishing = false, pageOpen = false, failed = status === "error" ? "save" : undefined } = tools;
  const own = statusText ?? STATUS[status];
  const words = following ? `${own}. ${following}` : own;
  // A change of status is said once, and so is the opening of the page tools.
  const [lastWords, setLastWords] = useState(own);
  const [lastOpen, setLastOpen] = useState(toolsOpen);
  const [said, setSaid] = useState("");
  if (own !== lastWords) {
    setLastWords(own);
    setSaid(own);
  }
  // A followed publish is said as its ring comes. Its going says nothing here: the note that takes its place speaks.
  const [lastFollowing, setLastFollowing] = useState(following);
  if (following !== lastFollowing) {
    setLastFollowing(following);
    if (following) setSaid(following);
  }
  if (toolsOpen !== lastOpen) {
    setLastOpen(toolsOpen);
    setSaid(toolsOpen ? ANNOUNCE.page : "");
  }

  // A publish that ends live says Published, then the bar folds, the person's own opening of it too.
  const [wasPublishing, setWasPublishing] = useState(publishing);
  const [done, setDone] = useState(false);
  if (publishing !== wasPublishing) {
    setWasPublishing(publishing);
    setDone(!publishing && status === "live" && !failed);
  }
  if (done && status !== "live") setDone(false);
  const shown = useShown(publishing ? "publishing" : status === "saving" ? "saving" : failed ?? (done ? "done" : "ready"));
  const latest = useRef({ toolsOpen, onAction });
  useEffect(() => void (latest.current = { toolsOpen, onAction }));
  useEffect(() => {
    if (shown !== "done") return;
    const wait = window.setTimeout(() => {
      setDone(false);
      if (latest.current.toolsOpen) latest.current.onAction("tools");
    }, DONE_HOLD);
    return () => clearTimeout(wait);
  }, [shown]);

  // A failure brings the bar up, and its retry plays out there: nothing folds it while it fails, a press outside does after.
  const failing = shown === "publish" || shown === "save";
  const [held, setHeld] = useState(failing);
  if (failing && !held) setHeld(true);
  if (held && shown === "ready") setHeld(false);
  const open = toolsOpen || held;
  // Whether the bar came up from a press on the dot.
  const [asked, setAsked] = useState(false);
  if (asked && !open) setAsked(false);

  // The page menu first, then the bar.
  const fold = () => {
    if (pageOpen) onAction("page");
    if (toolsOpen) onAction("tools");
    setHeld(failing);
  };
  // Pinned: a press outside folds nothing (a look at an earlier moment keeps its list while the page is pressed).
  const foldNow = useRef(fold);
  useEffect(() => void (foldNow.current = pinned ? () => {} : fold));
  useEffect(() => {
    if (!open) return;
    // Not instanceof Element: the canvas is another window.
    const press = (event: PointerEvent) => {
      if (!(event.target as Element).closest?.(".editor-chip-wrap")) foldNow.current();
    };
    // In the canvas a block may stop the press, so it is heard on its way down.
    const within = canvas && canvas !== document ? canvas : null;
    document.addEventListener("pointerdown", press);
    within?.addEventListener("pointerdown", press, true);
    return () => {
      document.removeEventListener("pointerdown", press);
      within?.removeEventListener("pointerdown", press, true);
    };
  }, [open, canvas]);

  // However the bar folded (Published, a retry that went through), the page menu doesn't outlive it.
  useEffect(() => {
    if (!open && pageOpen) latest.current.onAction("page");
  }, [open, pageOpen]);

  return (
    <div
      ref={wrap}
      className="editor-chip-wrap"
      data-open={open ? "" : undefined}
      onKeyDown={toolsOpen || pageOpen || (held && !failing) ? onEscape(() => (pageOpen ? onAction("page") : fold())) : undefined}
    >
      {/* The dot, hidden while the bar is up but kept in the page, so the bar's fold can hand focus back to it. */}
      <div className="editor-surface editor-chip">
        <button
          type="button"
          ref={chip}
          className="editor-btn"
          aria-expanded={open}
          onClick={() => {
            setAsked(true);
            onAction("tools");
          }}
        >
          <span className="editor-label">
            <span className="editor-dot" data-shape={dotShape(following ? { ...tools, publishing: true } : tools)} aria-hidden="true" />
            <span className="editor-chip-words">{words}</span>
          </span>
        </button>
      </div>
      {open && <Tools chip={chip} shown={shown} asked={asked} onAction={onAction} {...tools} />}
      {children}
      <p className="sr-only" aria-live="polite">{said}</p>
    </div>
  );
}
