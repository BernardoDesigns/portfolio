"use client";

import { useEffect, useId, useLayoutEffect, useRef, useState, useSyncExternalStore, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import {
  CaretGlyph, DesktopGlyph, DownGlyph, ErrorGlyph, HandleGlyph, ItalicGlyph,
  PhoneGlyph, RedoGlyph, TabletGlyph, UndoGlyph, UpGlyph,
} from "../icons";
import { onEscape } from "./keys";
import { keepSpot, nearest, serverSpot, spotFrom, spotName, spotSnapshot, step, subscribeSpot, type Spot } from "./spot";

export type BarMode = "page" | "text" | "image" | "block";
export type SaveStatus = "saved" | "saving" | "unpublished" | "live" | "error";
export type Device = "phone" | "tablet" | "desktop";
export type Mark = "h2" | "h3" | "bold" | "italic" | "link" | "list" | "quote" | "clear";
export type ImageSize = "inline" | "wide" | "full";
export type BarAction =
  | Mark
  | ImageSize
  | Device
  | "undo" | "redo" | "retry" | "publish" | "page"
  | "replace" | "alt" | "caption" | "settings" | "up" | "down" | "duplicate" | "delete"
  // Sent by Esc while `pickerOpen` is set: close the block picker.
  | "picker";

// The bar's 1px outline, once on each side, added to its content's width.
const BORDER_PX = 2;
// The room the strip leaves for the chevron cell when its controls do not all fit: the 20px glyph, centred, with 2px each side.
const CHEVRON_PX = 24;
// A press on the grip that moves less than this is not a drag.
const DRAG_PX = 4;
// Under this width the bar spans the window, so it has one column.
const narrow = () => !window.matchMedia("(min-width: 768px)").matches;
// Script hands the stylesheet an offset, never a place: the spot's own rules place the bar, and the offset is how far it
// is drawn from there.
const drawAt = (box: HTMLElement, x: number, y: number) => {
  box.style.setProperty("--drag-x", `${x}px`);
  box.style.setProperty("--drag-y", `${y}px`);
};
// A frame's document, when it is on this origin (the canvas is); null otherwise.
const inside = (frame: HTMLIFrameElement) => {
  try {
    return frame.contentDocument;
  } catch {
    return null;
  }
};
// Back to the spot, over the pour (the drag's no-easing rule comes off first).
const glideHome = (box: HTMLElement) => {
  delete box.dataset.dragging;
  drawAt(box, 0, 0);
};

const ANNOUNCE: Record<BarMode, string> = { page: "Page tools", text: "Text tools", image: "Image tools", block: "Block tools" };
const STATUS: Record<SaveStatus, string> = {
  saved: "Saved · draft",
  saving: "Saving",
  unpublished: "Unpublished changes",
  live: "Live",
  error: "Not saved",
};
const DEVICES: [Device, string, ReactNode][] = [
  ["phone", "Phone preview", <PhoneGlyph key="phone" />],
  ["tablet", "Tablet preview", <TabletGlyph key="tablet" />],
  ["desktop", "Desktop preview", <DesktopGlyph key="desktop" />],
];
// Bold shows a letter and italic a drawn glyph, so both carry their name for a screen reader.
const MARKS: Record<Mark, [ReactNode, string?]> = {
  h2: ["H2"], h3: ["H3"], bold: ["B", "Bold"], italic: [<ItalicGlyph key="italic" />, "Italic"],
  link: ["Link"], list: ["List"], quote: ["Quote"], clear: ["Clear"],
};
// The kinds of mark, each its own group: headings, inline, blocks, clear. A group with nothing passed is not drawn.
const MARK_GROUPS: Mark[][] = [["h2", "h3"], ["bold", "italic", "link"], ["list", "quote"], ["clear"]];
const SIZES: [ImageSize, string][] = [["inline", "Inline"], ["wide", "Wide"], ["full", "Full"]];

type ToolProps = {
  label: ReactNode;
  onPress: () => void;
  name?: string;
  pressed?: boolean;
  disabled?: boolean;
  // Set on a button that opens a menu: whether it is open.
  open?: boolean;
  className?: string;
};

// Disabled keeps focus and reads as 40 percent opacity, so it is aria-disabled and not the attribute.
function Tool({ label, onPress, name, pressed, disabled, open, className = "" }: ToolProps) {
  return (
    <button
      type="button"
      className={className ? `editor-btn ${className}` : "editor-btn"}
      aria-label={name}
      aria-pressed={pressed}
      aria-disabled={disabled || undefined}
      aria-haspopup={open === undefined ? undefined : "menu"}
      aria-expanded={open}
      onClick={disabled ? undefined : onPress}
    >
      {label}
    </button>
  );
}

function Group({ children }: { children: ReactNode }) {
  return <div className="editor-group">{children}</div>;
}

type Props = {
  mode: BarMode;
  onAction: (action: BarAction) => void;
  onDone: () => void;
  onExit: () => void;
  status?: SaveStatus;
  publishing?: boolean;
  device?: Device;
  canUndo?: boolean;
  canRedo?: boolean;
  // The bar's layer props. Esc closes the top layer only, so while a layer is open Esc on any bar control sends the bar's
  // own action for that layer ("page", "settings", "picker") to `onAction` and never runs Done or Exit. The parent must
  // pass the prop for as long as the layer is open, and close the layer when it gets that action. Focus goes back to the
  // control that opened the layer, by the layer's own return-focus. Only one layer is open at a time.
  // The parent also owns Esc from the canvas, where the bar cannot hear it: its `onDeselect` (BlockFrame) closes the open
  // layer first and returns false, and one `onKeyDown` on its edit root, made with the kit's `onEscape`, sends Esc to the
  // open layer from any other stop. The parent closes the layer inside the Esc handler itself, never after an await or a
  // transition: a parent that closes late loses the return of focus to the opener.
  // Whether the page menu under the Page button is open.
  pageOpen?: boolean;
  // Whether the settings popover under the bar is open.
  settingsOpen?: boolean;
  // Whether a block picker (under an add line, on the canvas) is open.
  pickerOpen?: boolean;
  marks?: Mark[];
  activeMarks?: Mark[];
  // The preset the image sits on, or empty for a custom span.
  size?: ImageSize | "";
  canMoveUp?: boolean;
  canMoveDown?: boolean;
  // False gives Publish its disabled look, and pressing it fires nothing. Default true.
  canPublish?: boolean;
  // Image and block controls that are disabled: replace, alt, caption, settings, inline, wide, full. A disabled size
  // button that matches `size` still shows pressed.
  disabled?: BarAction[];
  // A layer anchored under the bar: the page menu.
  children?: ReactNode;
};

// One bar, fixed at one of six spots, bottom centre to start. The grip moves it there by pointer or arrow keys, and the spot
// is kept across reloads. The mode swaps what it holds and its width follows, so it changes in place.
// Its controls scroll in a strip. The end that must stay readable (Done, or the save status and Publish)
// sits beside the strip, never over it.
export function FloatingBar({
  mode,
  onAction,
  onDone,
  onExit,
  status = "saved",
  publishing = false,
  device = "desktop",
  canUndo = false,
  canRedo = false,
  pageOpen = false,
  settingsOpen = false,
  pickerOpen = false,
  marks = [],
  activeMarks = [],
  size = "",
  canMoveUp = true,
  canMoveDown = true,
  canPublish = true,
  disabled = [],
  children,
}: Props) {
  const wrap = useRef<HTMLDivElement>(null);
  const hint = useId();
  const bar = useRef<HTMLDivElement>(null);
  const grip = useRef<HTMLButtonElement>(null);
  const strip = useRef<HTMLDivElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const pinned = useRef<HTMLDivElement>(null);

  // Script measures; CSS moves. The stylesheet snaps the strip's scroll to a control's left edge and never gets a scroll
  // position from here. This reads the strip and its controls, and sets two things: the strip's width, so it ends on a
  // control's right edge, and which way the chevron points (data-more on the bar). The bar's own width follows its content
  // to the fraction, and the stylesheet moves it there over the pour.
  useEffect(() => {
    const widthOf = (element: HTMLElement | null) => element?.getBoundingClientRect().width ?? 0;
    const fit = () => {
      const box = strip.current!;
      const margin = parseFloat(getComputedStyle(bar.current!.parentElement!).left);
      // The grip and the pinned end both sit beside the strip, so both count as the pinned part.
      const pinnedWidth = widthOf(pinned.current) + widthOf(grip.current);
      const room = document.documentElement.clientWidth - 2 * margin - BORDER_PX - pinnedWidth;
      const origin = track.current!.getBoundingClientRect().left;
      const edges = [...track.current!.querySelectorAll(".editor-btn")].map((control) => {
        const { left, right } = control.getBoundingClientRect();
        return [left - origin, right - origin];
      });
      if (!edges.length) return;
      const content = edges[edges.length - 1][1];
      const fits = content <= room;
      // The strip leaves the chevron its cell. It ends on the last control edge that fits from where it now rests.
      const rest = box.scrollLeft;
      const reach = room - CHEVRON_PX;
      const ends = edges.map(([, to]) => to).filter((to) => to > rest + 1);
      // A control wider than the strip may rest part way across it (CSS lets a snap area bigger than the strip do so).
      // The strip then takes that control's width, and the snap carries it to the control's left edge.
      const across = edges.find(([from, to]) => from < rest - 1 && to > rest + 1);
      const fitted = Math.max(ends[0] - rest, ...ends.filter((to) => to - rest <= reach).map((to) => to - rest));
      const width = fits ? content : across ? across[1] - across[0] : fitted;
      const more = fits ? "none" : ends.some((to) => to > rest + width + 1) ? "right" : rest > 1 ? "left" : "none";
      box.style.width = `${width}px`;
      bar.current!.dataset.more = more;
      bar.current!.dataset.hint = room - width >= CHEVRON_PX ? "on" : "off";
      bar.current!.style.setProperty("--bar-width", `${(fits ? content : room) + pinnedWidth + BORDER_PX}px`);
    };
    let settle = 0;
    const onScroll = () => {
      clearTimeout(settle);
      settle = window.setTimeout(fit, 120);
    };
    const watch = new ResizeObserver(fit);
    watch.observe(track.current!);
    watch.observe(pinned.current!);
    const scroller = strip.current!;
    scroller.addEventListener("scroll", onScroll);
    scroller.addEventListener("scrollend", fit);
    window.addEventListener("resize", fit);
    return () => {
      clearTimeout(settle);
      watch.disconnect();
      scroller.removeEventListener("scroll", onScroll);
      scroller.removeEventListener("scrollend", fit);
      window.removeEventListener("resize", fit);
    };
  }, []);

  // The page menu hangs under Page: its left edge at Page's, pulled left only as far as keeps it inside the bar's width.
  // Script measures and hands the place to the stylesheet. It reads again whenever one of the three can have moved: the menu
  // swaps for a question or changes width, the bar's width pours, or the strip scrolls Page along.
  useLayoutEffect(() => {
    if (!pageOpen) return;
    const wrap = bar.current!.parentElement!;
    const scroller = strip.current!;
    const sizes = new ResizeObserver(() => anchor());
    const anchor = () => {
      const menu = wrap.querySelector(":scope > .editor-menu");
      const page = track.current!.querySelector('[aria-haspopup="menu"]');
      if (!menu || !page) return;
      sizes.observe(menu);
      const room = wrap.getBoundingClientRect();
      const left = Math.min(page.getBoundingClientRect().left - room.left, room.width - menu.getBoundingClientRect().width);
      wrap.style.setProperty("--menu-left", `${Math.max(0, left)}px`);
    };
    anchor();
    sizes.observe(bar.current!);
    const swaps = new MutationObserver(anchor);
    swaps.observe(wrap, { childList: true });
    scroller.addEventListener("scroll", anchor);
    window.addEventListener("resize", anchor);
    return () => {
      sizes.disconnect();
      swaps.disconnect();
      scroller.removeEventListener("scroll", anchor);
      window.removeEventListener("resize", anchor);
    };
  }, [pageOpen]);

  // The spot. The server and the first paint have the start; then the kept spot, with no glide.
  const name = useSyncExternalStore(subscribeSpot, spotSnapshot, serverSpot);
  const spot = spotFrom(name);
  // Where the bar was drawn before a move, so the stylesheet can glide it from there to its new spot.
  const from = useRef<DOMRect | null>(null);
  // A press on the grip: where it started, and whether it has moved far enough to be a drag.
  // box is where the bar was drawn at the press, and base the offset it was drawn at.
  const press = useRef<{ x: number; y: number; box: DOMRect; base: number[]; moved: boolean; end: () => void } | null>(null);

  // After a move the offset starts at the old place, with no transition, and the stylesheet glides it to 0.
  useLayoutEffect(() => {
    const was = from.current;
    from.current = null;
    if (!was) return;
    const box = wrap.current!;
    box.dataset.dragging = "";
    drawAt(box, 0, 0);
    const now = box.getBoundingClientRect();
    drawAt(box, was.left - now.left, was.top - now.top);
    void getComputedStyle(box).translate;
    glideHome(box);
  }, [name]);

  const moveTo = (next: Spot) => {
    from.current = wrap.current!.getBoundingClientRect();
    keepSpot(next);
  };

  // A drag ends one of two ways: settled at the nearest spot on release, or put back where it started on Esc, a lost
  // pointer or a window that loses focus.
  const endPress = (settle: boolean) => {
    const held = press.current;
    if (!held) return;
    press.current = null;
    held.end();
    if (!held.moved) return;
    const { clientWidth, clientHeight } = document.documentElement;
    const margin = parseFloat(getComputedStyle(wrap.current!).left);
    const next = nearest(wrap.current!.getBoundingClientRect(), { width: clientWidth, height: clientHeight, margin }, spot, narrow());
    if (settle && spotName(next) !== spotName(spot)) moveTo(next);
    else glideHome(wrap.current!);
  };
  const onGripDown = (event: PointerEvent<HTMLButtonElement>) => {
    if (event.button !== 0) return;
    const target = event.currentTarget;
    target.setPointerCapture(event.pointerId);
    const cancel = () => endPress(false);
    // Esc during a drag puts the bar back and goes no further: no Done, no Exit, no layer closes.
    const escape = (key: globalThis.KeyboardEvent) => {
      if (key.key !== "Escape") return;
      key.preventDefault();
      key.stopPropagation();
      cancel();
    };
    // A press on the grip may leave focus in the canvas frame (the editor holds presses so the canvas keeps its
    // selection), so the Esc can land in that frame's document. Listen there too, ahead of the canvas's own keys.
    const docs = [document, ...[...document.querySelectorAll("iframe")].map(inside)].filter((each): each is Document => !!each);
    window.addEventListener("blur", cancel);
    for (const each of docs) each.addEventListener("keydown", escape, true);
    press.current = {
      x: event.clientX,
      y: event.clientY,
      box: wrap.current!.getBoundingClientRect(),
      base: ["--drag-x", "--drag-y"].map((name) => parseFloat(wrap.current!.style.getPropertyValue(name)) || 0),
      moved: false,
      end: () => {
        window.removeEventListener("blur", cancel);
        for (const each of docs) each.removeEventListener("keydown", escape, true);
        if (target.hasPointerCapture(event.pointerId)) target.releasePointerCapture(event.pointerId);
      },
    };
  };
  // The bar follows the pointer, kept whole inside the window.
  const onGripMove = (event: PointerEvent<HTMLButtonElement>) => {
    const held = press.current;
    if (!held) return;
    const [dx, dy] = [event.clientX - held.x, event.clientY - held.y];
    if (!held.moved && Math.hypot(dx, dy) < DRAG_PX) return;
    held.moved = true;
    wrap.current!.dataset.dragging = "";
    const { clientWidth, clientHeight } = document.documentElement;
    const { box, base } = held;
    const clamp = (d: number, before: number, after: number) => Math.min(Math.max(d, -before), after);
    drawAt(wrap.current!, base[0] + clamp(dx, box.left, clientWidth - box.right), base[1] + clamp(dy, box.top, clientHeight - box.bottom));
  };

  // The grip's keys: arrows move the bar a spot at a time, and the new spot is said once. At an edge nothing happens.
  const onGripKey = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (!event.key.startsWith("Arrow")) return;
    event.preventDefault();
    const next = step(spot, event.key, narrow());
    if (!next) return;
    moveTo(next);
    // A no-break space tells a repeat of the last words apart, so a move back to a spot said before is said again.
    const words = `Bar moved to ${spotName(next)}`;
    setSaid((was) => (was === words ? `${words} ` : words));
  };

  // The mode is said when it changes, and not when the bar first shows: nothing has changed then.
  const [lastMode, setLastMode] = useState(mode);
  const [said, setSaid] = useState("");
  if (mode !== lastMode) {
    setLastMode(mode);
    setSaid(ANNOUNCE[mode]);
  }

  const act = (action: BarAction) => () => onAction(action);
  const off = (action: BarAction) => disabled.includes(action);
  // Esc closes the top layer only: the page menu or the settings popover while one is open, otherwise the bar leaves its mode.
  // The popover gives focus back to the Settings button as it closes.
  let escape = mode === "page" ? onExit : onDone;
  if (pageOpen) escape = act("page");
  if (settingsOpen) escape = act("settings");
  if (pickerOpen) escape = act("picker");

  const edit = (
    <>
      <Tool label={<UpGlyph />} name="Move up" disabled={!canMoveUp} onPress={act("up")} />
      <Tool label={<DownGlyph />} name="Move down" disabled={!canMoveDown} onPress={act("down")} />
      <Tool label="Duplicate" onPress={act("duplicate")} />
      <Tool label="Delete" onPress={act("delete")} />
    </>
  );

  return (
    <div ref={wrap} className="editor-bar-wrap" data-row={spot.row} data-column={spot.column} onKeyDown={onEscape(escape)}>
      <div ref={bar} className="editor-surface editor-bar" role="group" aria-label={ANNOUNCE[mode]}>
        <button
          ref={grip}
          type="button"
          className="editor-btn editor-grip"
          aria-label={`Move bar, ${spotName(spot)}`}
          aria-describedby={hint}
          onPointerDown={onGripDown}
          onPointerMove={onGripMove}
          onPointerUp={() => endPress(true)}
          onPointerCancel={() => endPress(false)}
          onLostPointerCapture={() => endPress(false)}
          onKeyDown={onGripKey}
        >
          <HandleGlyph />
        </button>
        <div ref={strip} className="editor-scroll">
          <div ref={track} className="editor-track">
            {mode === "page" && (
              <>
                <Group>
                  {DEVICES.map(([id, name, icon]) => (
                    <Tool key={id} label={icon} name={name} pressed={device === id} onPress={act(id)} />
                  ))}
                </Group>
                <Group>
                  <Tool label={<UndoGlyph />} name="Undo" disabled={!canUndo} onPress={act("undo")} />
                  <Tool label={<RedoGlyph />} name="Redo" disabled={!canRedo} onPress={act("redo")} />
                </Group>
                <Group>
                  <Tool label={<>Page<CaretGlyph /></>} open={pageOpen} onPress={act("page")} />
                </Group>
              </>
            )}
            {mode === "text" && (
              <>
                {MARK_GROUPS.map((kinds) => kinds.filter((mark) => marks.includes(mark)))
                  .filter((shown) => shown.length)
                  .map((shown) => (
                    <Group key={shown[0]}>
                      {shown.map((mark) => (
                        <Tool key={mark} label={MARKS[mark][0]} name={MARKS[mark][1]} pressed={activeMarks.includes(mark)} onPress={act(mark)} />
                      ))}
                    </Group>
                  ))}
              </>
            )}
            {mode === "image" && (
              <>
                <Group>
                  <Tool label="Replace image" disabled={off("replace")} onPress={act("replace")} />
                  <Tool label="Alt text" disabled={off("alt")} onPress={act("alt")} />
                  <Tool label="Caption" disabled={off("caption")} onPress={act("caption")} />
                </Group>
                <Group>
                  {SIZES.map(([id, label]) => (
                    <Tool key={id} label={label} pressed={size === id} disabled={off(id)} onPress={act(id)} />
                  ))}
                </Group>
                <Group>{edit}</Group>
              </>
            )}
            {mode === "block" && (
              <>
                <Group>
                  <Tool label="Settings" disabled={off("settings")} onPress={act("settings")} />
                </Group>
                <Group>{edit}</Group>
              </>
            )}
          </div>
        </div>
        {/* A hint, not a control: which way the strip has more. It fills what the strip leaves, against the pinned end. */}
        <span className="editor-more" aria-hidden="true">
          <CaretGlyph />
        </span>
        <div ref={pinned} className="editor-pinned">
          {mode === "page" ? (
            <>
              <Group>
                <span role="status" className="editor-save">
                  {status === "error" && <ErrorGlyph />}
                  {STATUS[status]}
                </span>
                {status === "error" && <Tool label="Try again" onPress={act("retry")} />}
              </Group>
              <Tool
                label={publishing ? "Publishing" : "Publish"}
                disabled={publishing || status === "live" || !canPublish}
                onPress={act("publish")}
                className="editor-fill"
              />
            </>
          ) : (
            <Tool label="Done" onPress={onDone} />
          )}
        </div>
      </div>
      {children}
      <p className="sr-only" aria-live="polite">{said}</p>
      <p id={hint} className="sr-only">
        Drag, or use the arrow keys
      </p>
    </div>
  );
}
