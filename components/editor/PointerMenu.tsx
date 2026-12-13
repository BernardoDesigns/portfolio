"use client";

// Pointer menu, part 1: the tools sit right under the selected element (or above it), and the page tools live in one status
// chip parked at the bottom right. The signatures were agreed with the cms window, which wires them. Spec: docs/specs/pointer-menu.md.

import { Children, isValidElement, useEffect, useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import { ErrorGlyph } from "../icons";
import { ANNOUNCE, ElementTools, Group, PageTools, Pill, PublishTool, STATUS, Tool } from "./tools";
import { onEscape, useReturnFocus } from "./keys";
import type { BarAction, Device, ElementToolsProps, SaveStatus } from "./types";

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
      const [right, bottom] = [document.documentElement.clientWidth, window.innerHeight];
      const chip = document.querySelector(".editor-chip")?.getBoundingClientRect();
      const left = Math.max(EDGE, Math.min(last.left, right - width - EDGE));
      const under = last.top + last.height + GAP;
      const over = last.top - GAP - height;
      const onChip = (top: number) =>
        !!chip && left < chip.right && left + width > chip.left && top < chip.bottom && top + height > chip.top;
      const fits = (top: number) => top >= EDGE && top + height <= bottom - EDGE && !onChip(top);
      const below = fits(under) || (!fits(over) && bottom - under >= last.top - GAP);
      box.style.left = `${left}px`;
      box.style.setProperty("--room", `${right - left - EDGE}px`);
      const top = below ? under : over;
      box.style.top = `${top}px`;
      box.dataset.side = below ? "under" : "over";
      // A layer hung from the menu gets the room it has and scrolls inside it, never past the window: on the menu's far
      // side from the element when it has LAYER_ROOM there, else on whichever side of the menu has more.
      const [roomUnder, roomOver] = [bottom - EDGE - (top + height + LAYER_GAP), top - LAYER_GAP - EDGE];
      const [away, toward] = below ? [roomUnder, roomOver] : [roomOver, roomUnder];
      const layerUnder = away >= LAYER_ROOM || away >= toward ? below : !below;
      box.dataset.layer = layerUnder ? "under" : "over";
      box.style.setProperty("--room-y", `${Math.max(0, layerUnder ? roomUnder : roomOver)}px`);
    };
    place();
    const watch = new ResizeObserver(place);
    watch.observe(box);
    window.addEventListener("resize", place);
    return () => {
      watch.disconnect();
      window.removeEventListener("resize", place);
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
  const layer = settingsOpen ? "settings" : Children.toArray(children).some(isValidElement) ? "link" : null;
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
          <Pill label={ANNOUNCE[mode]} margin={EDGE}>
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
  // The status words come from lib/puck and are rendered as given, readable at 768px and up; under 768px the chip shows
  // its dot and keeps the words as its accessible name. A polite live region says a change of status once.
  status: SaveStatus;
  statusText?: string;
  publishing?: boolean;
  canPublish?: boolean;
  canUndo?: boolean;
  canRedo?: boolean;
  device?: Device;
  // Whether the page tools (previews, undo, redo, Page, Publish) are open above the chip. A click on the chip asks for
  // them with onAction("tools"); an outside press or Esc closes them with the same action, and focus goes back to the
  // chip. The toolbar keeps its accessible name, "Page tools".
  toolsOpen?: boolean;
  // Whether the page menu, which hangs above the chip, is open. Exit edit mode stays in the page menu.
  pageOpen?: boolean;
  onAction: (action: BarAction | "tools") => void;
  // A layer that hangs above the chip: the page menu, the messages layer.
  children?: ReactNode;
};

type ToolsProps = Omit<StatusChipProps, "statusText" | "toolsOpen" | "children" | "onAction"> & {
  chip: RefObject<HTMLButtonElement | null>;
  onAction: (action: BarAction) => void;
};

// The page tools, above the chip. Mounted only while open, so focus goes back to the chip as they close.
function Tools({ chip, status, publishing, canPublish, onAction, ...page }: ToolsProps) {
  useReturnFocus({ opener: () => chip.current });
  return (
    <Pill
      label={ANNOUNCE.page}
      margin={PARK}
      end={
        <>
          {status === "error" && (
            <Group>
              <Tool label="Try again" onPress={() => onAction("retry")} />
            </Group>
          )}
          <PublishTool status={status} publishing={publishing} canPublish={canPublish} onAction={onAction} />
        </>
      }
    >
      <PageTools onAction={onAction} {...page} />
    </Pill>
  );
}

// One shape per state, so the dot reads without color but for Live: a ring saves, a dashed ring publishes (whatever the status),
// Marking pink is live, and a solid dot is saved or unpublished.
const dotShape = ({ status, publishing }: Pick<StatusChipProps, "status" | "publishing">) =>
  publishing ? "dashed" : status === "saving" ? "ring" : status === "live" ? "live" : "solid";

// Parked 16px from the bottom right of the window, the only parked thing on the page. A normal Tab stop, last in the chrome.
export function StatusChip({ statusText, toolsOpen = false, onAction, children, ...tools }: StatusChipProps) {
  const chip = useRef<HTMLButtonElement>(null);
  const words = statusText ?? STATUS[tools.status];
  // A change of status is said once, and so is the opening of the page tools.
  const [lastWords, setLastWords] = useState(words);
  const [lastOpen, setLastOpen] = useState(toolsOpen);
  const [said, setSaid] = useState("");
  if (words !== lastWords) {
    setLastWords(words);
    setSaid(words);
  }
  if (toolsOpen !== lastOpen) {
    setLastOpen(toolsOpen);
    setSaid(toolsOpen ? ANNOUNCE.page : "");
  }

  const { pageOpen = false } = tools;
  useEffect(() => {
    if (!toolsOpen) return;
    const press = (event: PointerEvent) => {
      if ((event.target as Element).closest(".editor-chip-wrap")) return;
      if (pageOpen) onAction("page");
      onAction("tools");
    };
    document.addEventListener("pointerdown", press);
    return () => document.removeEventListener("pointerdown", press);
  }, [toolsOpen, pageOpen, onAction]);

  return (
    <div className="editor-chip-wrap" onKeyDown={toolsOpen ? onEscape(() => onAction(pageOpen ? "page" : "tools")) : undefined}>
      <div className="editor-surface editor-chip">
        <button type="button" ref={chip} className="editor-btn" aria-expanded={toolsOpen} onClick={() => onAction("tools")}>
          <span className="editor-label">
            {tools.status === "error" ? <ErrorGlyph /> : <span className="editor-dot" data-shape={dotShape(tools)} aria-hidden="true" />}
            <span className="editor-chip-words">{words}</span>
          </span>
        </button>
      </div>
      {toolsOpen && <Tools chip={chip} onAction={onAction} {...tools} />}
      {children}
      <p className="sr-only" aria-live="polite">{said}</p>
    </div>
  );
}
