"use client";

import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import {
  CaretGlyph, DesktopFilledGlyph, DesktopGlyph, DownGlyph, ErrorGlyph, ItalicGlyph, PhoneFilledGlyph,
  PhoneGlyph, RedoGlyph, TabletFilledGlyph, TabletGlyph, UndoGlyph, UpGlyph,
} from "../icons";
import { onEscape } from "./keys";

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

export const ANNOUNCE: Record<BarMode, string> = { page: "Page tools", text: "Text tools", image: "Image tools", block: "Block tools" };
export const STATUS: Record<SaveStatus, string> = {
  saved: "Saved · draft",
  saving: "Saving",
  unpublished: "Unpublished changes",
  live: "Live",
  error: "Not saved",
};
// Each preview has an outlined glyph, and a filled one for the selected preview.
const DEVICES: [Device, string, ReactNode, ReactNode][] = [
  ["phone", "Phone preview", <PhoneGlyph key="phone" />, <PhoneFilledGlyph key="phone" />],
  ["tablet", "Tablet preview", <TabletGlyph key="tablet" />, <TabletFilledGlyph key="tablet" />],
  ["desktop", "Desktop preview", <DesktopGlyph key="desktop" />, <DesktopFilledGlyph key="desktop" />],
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
export function Tool({ label, onPress, name, pressed, disabled, open, className = "" }: ToolProps) {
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
      {/* The label's own box: the hover underscore spans it, not the 44px cell. */}
      <span className="editor-label">{label}</span>
    </button>
  );
}

export function Group({ children }: { children: ReactNode }) {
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

type PillProps = {
  // The toolbar's accessible name.
  label: string;
  // The room the pill leaves the window at each side. Left out, it reads the margin from where its wrapper sits (the bar's).
  margin?: number;
  // The end that must stay readable, beside the strip: Done, or Publish.
  end?: ReactNode;
  children: ReactNode;
};

// The pill the bar, the pointer menu and the page tools share. Its controls scroll in a strip, and the end that must stay
// readable sits beside the strip, never over it.
export function Pill({ label, margin, end, children }: PillProps) {
  const bar = useRef<HTMLDivElement>(null);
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
      const gutter = margin ?? parseFloat(getComputedStyle(bar.current!.parentElement!).left);
      const pinnedWidth = widthOf(pinned.current);
      const room = document.documentElement.clientWidth - 2 * gutter - BORDER_PX - pinnedWidth;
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
    if (pinned.current) watch.observe(pinned.current);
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
  }, [margin]);

  return (
    <div
      ref={bar}
      className="editor-surface editor-bar"
      role="group"
      aria-label={label}
      // Element tools rest quieter than page tools (globals.css).
      data-tools={label === ANNOUNCE.page ? "page" : "element"}
    >
      <div ref={strip} className="editor-scroll">
        <div ref={track} className="editor-track">
          {children}
        </div>
      </div>
      {/* A hint, not a control: which way the strip has more. It fills what the strip leaves, against the pinned end. */}
      <span className="editor-more" aria-hidden="true">
        <CaretGlyph />
      </span>
      {end && (
        <div ref={pinned} className="editor-pinned">
          {end}
        </div>
      )}
    </div>
  );
}

export type ElementToolsProps = Pick<Props, "marks" | "activeMarks" | "size" | "canMoveUp" | "canMoveDown" | "disabled"> & {
  mode: Exclude<BarMode, "page">;
  onAction: (action: BarAction) => void;
};

// The tools of a selected element: the bar's text, image and block modes, and the pointer menu's.
export function ElementTools({
  mode,
  onAction,
  marks = [],
  activeMarks = [],
  size = "",
  canMoveUp = true,
  canMoveDown = true,
  disabled = [],
}: ElementToolsProps) {
  const act = (action: BarAction) => () => onAction(action);
  const off = (action: BarAction) => disabled.includes(action);
  const edit = (
    <>
      <Tool label={<UpGlyph />} name="Move up" disabled={!canMoveUp} onPress={act("up")} />
      <Tool label={<DownGlyph />} name="Move down" disabled={!canMoveDown} onPress={act("down")} />
      <Tool label="Duplicate" onPress={act("duplicate")} />
      <Tool label="Delete" onPress={act("delete")} />
    </>
  );
  return (
    <>
      {mode === "text" &&
        MARK_GROUPS.map((kinds) => kinds.filter((mark) => marks.includes(mark)))
          .filter((shown) => shown.length)
          .map((shown) => (
            <Group key={shown[0]}>
              {shown.map((mark) => (
                <Tool key={mark} label={MARKS[mark][0]} name={MARKS[mark][1]} pressed={activeMarks.includes(mark)} disabled={off(mark)} onPress={act(mark)} />
              ))}
            </Group>
          ))}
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
    </>
  );
}

type PageToolsProps = Pick<Props, "device" | "canUndo" | "canRedo" | "pageOpen"> & { onAction: (action: BarAction) => void };

// The page tools: the previews, undo and redo, and Page. Publish and the save status sit at the pinned end.
export function PageTools({ onAction, device = "desktop", canUndo = false, canRedo = false, pageOpen = false }: PageToolsProps) {
  const act = (action: BarAction) => () => onAction(action);
  return (
    <>
      <Group>
        {DEVICES.map(([id, name, icon, filled]) => (
          <Tool key={id} label={device === id ? filled : icon} name={name} pressed={device === id} onPress={act(id)} className="editor-device" />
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
  );
}

type PublishToolProps = Pick<Props, "status" | "publishing" | "canPublish"> & { onAction: (action: BarAction) => void };

// Publish, the one full fill. It is disabled while it waits, once the page is live, and when `canPublish` is false.
export function PublishTool({ onAction, status = "saved", publishing = false, canPublish = true }: PublishToolProps) {
  return (
    <Tool
      label={publishing ? "Publishing" : "Publish"}
      disabled={publishing || status === "live" || !canPublish}
      onPress={() => onAction("publish")}
      className="editor-fill"
    />
  );
}

// One bar, fixed at the top. The mode swaps what it holds and its width follows, so it changes in place.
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

  // The page menu hangs under Page: its left edge at Page's, pulled left only as far as keeps it inside the bar's width.
  // Script measures and hands the place to the stylesheet. It reads again whenever one of the three can have moved: the menu
  // swaps for a question or changes width, the bar's width pours, or the strip scrolls Page along.
  useLayoutEffect(() => {
    if (!pageOpen) return;
    const box = wrap.current!;
    const scroller = box.querySelector(".editor-scroll")!;
    const sizes = new ResizeObserver(() => anchor());
    const anchor = () => {
      const menu = box.querySelector(":scope > .editor-menu");
      const page = box.querySelector('.editor-track [aria-haspopup="menu"]');
      if (!menu || !page) return;
      sizes.observe(menu);
      const room = box.getBoundingClientRect();
      const left = Math.min(page.getBoundingClientRect().left - room.left, room.width - menu.getBoundingClientRect().width);
      box.style.setProperty("--menu-left", `${Math.max(0, left)}px`);
    };
    anchor();
    sizes.observe(box.querySelector(".editor-bar")!);
    const swaps = new MutationObserver(anchor);
    swaps.observe(box, { childList: true });
    scroller.addEventListener("scroll", anchor);
    window.addEventListener("resize", anchor);
    return () => {
      sizes.disconnect();
      swaps.disconnect();
      scroller.removeEventListener("scroll", anchor);
      window.removeEventListener("resize", anchor);
    };
  }, [pageOpen]);

  // The mode is said when it changes, and not when the bar first shows: nothing has changed then.
  const [lastMode, setLastMode] = useState(mode);
  const [said, setSaid] = useState("");
  if (mode !== lastMode) {
    setLastMode(mode);
    setSaid(ANNOUNCE[mode]);
  }

  const act = (action: BarAction) => () => onAction(action);
  // Esc closes the top layer only: the page menu or the settings popover while one is open, otherwise the bar leaves its mode.
  // The popover gives focus back to the Settings button as it closes.
  let escape = mode === "page" ? onExit : onDone;
  if (pageOpen) escape = act("page");
  if (settingsOpen) escape = act("settings");
  if (pickerOpen) escape = act("picker");

  return (
    <div ref={wrap} className="editor-bar-wrap" onKeyDown={onEscape(escape)}>
      <Pill
        label={ANNOUNCE[mode]}
        end={
          mode === "page" ? (
            <>
              <Group>
                <span role="status" className="editor-save">
                  {status === "error" && <ErrorGlyph />}
                  {STATUS[status]}
                </span>
                {status === "error" && <Tool label="Try again" onPress={act("retry")} />}
              </Group>
              <PublishTool status={status} publishing={publishing} canPublish={canPublish} onAction={onAction} />
            </>
          ) : (
            <Tool label="Done" onPress={onDone} />
          )
        }
      >
        {mode === "page" ? (
          <PageTools onAction={onAction} device={device} canUndo={canUndo} canRedo={canRedo} pageOpen={pageOpen} />
        ) : (
          <ElementTools
            mode={mode}
            onAction={onAction}
            marks={marks}
            activeMarks={activeMarks}
            size={size}
            canMoveUp={canMoveUp}
            canMoveDown={canMoveDown}
            disabled={disabled}
          />
        )}
      </Pill>
      {children}
      <p className="sr-only" aria-live="polite">{said}</p>
    </div>
  );
}
