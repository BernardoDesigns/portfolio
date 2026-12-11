"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { CaretGlyph, DesktopGlyph, DownGlyph, ErrorGlyph, ItalicGlyph, PhoneGlyph, RedoGlyph, TabletGlyph, UndoGlyph, UpGlyph } from "../icons";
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
  | "replace" | "alt" | "caption" | "settings" | "up" | "down" | "duplicate" | "delete";

// The bar's 1px outline, once on each side, added to its content's width.
const BORDER_PX = 2;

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
const MARKS: [Mark, ReactNode, string?][] = [
  ["h2", "H2"], ["h3", "H3"], ["bold", "B", "Bold"], ["italic", <ItalicGlyph key="italic" />, "Italic"],
  ["link", "Link"], ["list", "List"], ["quote", "Quote"], ["clear", "Clear"],
];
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
  // Whether the page menu under the Page button is open.
  pageOpen?: boolean;
  marks?: Mark[];
  activeMarks?: Mark[];
  // The preset the image sits on, or empty for a custom span.
  size?: ImageSize | "";
  canMoveUp?: boolean;
  canMoveDown?: boolean;
  // A layer anchored under the bar: the page menu.
  children?: ReactNode;
};

// One bar, fixed at the top. The mode swaps what it holds and its width follows, so it changes in place.
export function FloatingBar({
  mode, onAction, onDone, onExit, status = "saved", publishing = false, device = "desktop", canUndo = false, canRedo = false,
  pageOpen = false, marks = [], activeMarks = [], size = "", canMoveUp = true, canMoveDown = true, children,
}: Props) {
  const bar = useRef<HTMLDivElement>(null);
  const track = useRef<HTMLDivElement>(null);

  // The track is as wide as its controls. The bar takes that width, and the stylesheet moves it there over the pour duration.
  useEffect(() => {
    const watch = new ResizeObserver(([entry]) => {
      bar.current?.style.setProperty("--bar-width", `${entry.borderBoxSize[0].inlineSize + BORDER_PX}px`);
    });
    watch.observe(track.current!);
    return () => watch.disconnect();
  }, []);

  const act = (action: BarAction) => () => onAction(action);
  const done = (
    <div className="editor-pin">
      <Tool label="Done" onPress={onDone} />
    </div>
  );
  const edit = (
    <>
      <Tool label={<UpGlyph />} name="Move up" disabled={!canMoveUp} onPress={act("up")} />
      <Tool label={<DownGlyph />} name="Move down" disabled={!canMoveDown} onPress={act("down")} />
      <Tool label="Duplicate" onPress={act("duplicate")} />
      <Tool label="Delete" onPress={act("delete")} />
    </>
  );

  return (
    <div className="editor-bar-wrap" onKeyDown={onEscape(mode === "page" ? onExit : onDone)}>
      <div ref={bar} className="editor-surface editor-bar" role="group" aria-label={ANNOUNCE[mode]}>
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
                <span role="status" className="editor-save">
                  {status === "error" && <ErrorGlyph />}
                  {STATUS[status]}
                </span>
                {status === "error" && <Tool label="Try again" onPress={act("retry")} />}
              </Group>
              <Group>
                <Tool label={<>Page<CaretGlyph /></>} open={pageOpen} onPress={act("page")} />
              </Group>
              <div className="editor-pin">
                <Tool
                  label={publishing ? "Publishing" : "Publish"}
                  disabled={publishing || status === "live"}
                  onPress={act("publish")}
                  className="editor-fill"
                />
              </div>
            </>
          )}
          {mode === "text" && (
            <>
              <Group>
                {MARKS.filter(([mark]) => marks.includes(mark)).map(([mark, label, name]) => (
                  <Tool key={mark} label={label} name={name} pressed={activeMarks.includes(mark)} onPress={act(mark)} />
                ))}
              </Group>
              {done}
            </>
          )}
          {mode === "image" && (
            <>
              <Group>
                <Tool label="Replace image" onPress={act("replace")} />
                <Tool label="Alt text" onPress={act("alt")} />
                <Tool label="Caption" onPress={act("caption")} />
              </Group>
              <Group>
                {SIZES.map(([id, label]) => (
                  <Tool key={id} label={label} pressed={size === id} onPress={act(id)} />
                ))}
              </Group>
              <Group>{edit}</Group>
              {done}
            </>
          )}
          {mode === "block" && (
            <>
              <Group>
                <Tool label="Settings" onPress={act("settings")} />
              </Group>
              <Group>{edit}</Group>
              {done}
            </>
          )}
        </div>
      </div>
      {children}
      <p className="sr-only" aria-live="polite">{ANNOUNCE[mode]}</p>
    </div>
  );
}
