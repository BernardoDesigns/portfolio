"use client";

// Pointer menu, part 1: the component signatures, agreed with the cms window, so lib/puck can wire against them while the
// site window builds the insides. The bodies render nothing yet. Spec: docs/specs/pointer-menu.md.

import type { ReactNode } from "react";
import type { BarAction, Device, ImageSize, Mark, SaveStatus } from "./FloatingBar";

// A box in top-window coordinates (CSS pixels from the top left of the browser window, as getBoundingClientRect gives
// them in the top document). lib/puck adds the canvas iframe's own offset to the element's rect inside the iframe.
export type Box = { top: number; left: number; width: number; height: number };

// The tools for one selected element. Page tools are not here: they open from the StatusChip.
export type ElementMode = "text" | "image" | "block";

export type PointerMenuProps = {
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
  marks?: Mark[];
  activeMarks?: Mark[];
  size?: ImageSize | "";
  canMoveUp?: boolean;
  canMoveDown?: boolean;
  disabled?: BarAction[];
  // Whether the settings popover is open. It hangs from the menu on the side away from the element.
  settingsOpen?: boolean;
  // A layer that hangs from the menu, on the side away from the element: the link layer, the settings popover.
  children?: ReactNode;
};

// Folded when `anchor` is null. Its toolbar keeps its accessible name ("Text tools", "Image tools", "Block tools").
export function PointerMenu(props: PointerMenuProps): ReactNode {
  void props;
  return null;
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

// Parked 16px from the bottom right of the window, the only parked thing on the page. A normal Tab stop, last in the chrome.
export function StatusChip(props: StatusChipProps): ReactNode {
  void props;
  return null;
}

// Part 2 (its own PR): the 32px pencil dot that follows the pointer. Listed here so the cms window can plan the wiring.
export type PointerDotProps = {
  // The pointer in top-window coordinates, or null when it is off the page. Over the canvas iframe the kit cannot see
  // pointer events, so lib/puck forwards pointermove, pointerenter and pointerleave from the canvas document, adding the
  // iframe's offset, at most once per frame. lib/puck also sets data-edit-hover on the hovered editable element; the kit's
  // canvas CSS draws the dashed outline and hides the cursor outside open fields.
  pointer: { x: number; y: number } | null;
};
