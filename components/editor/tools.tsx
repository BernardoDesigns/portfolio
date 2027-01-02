"use client";

// The pieces the pointer menu and the status chip share: the pill, its tools, and the words they say.

import { useEffect, useRef, useState, type MouseEvent, type ReactNode, type RefObject } from "react";
import {
  CaretGlyph, CheckGlyph, FaceGlyph, LockGlyph, DesktopFilledGlyph, DesktopGlyph, DownGlyph, ItalicGlyph, UnderlineGlyph, PhoneFilledGlyph,
  PhoneGlyph, RedoGlyph, StopGlyph, TabletFilledGlyph, TabletGlyph, UndoGlyph, UpGlyph, WarningGlyph,
} from "../icons";

import type { BarAction, BarMode, Device, ElementToolsProps, Failed, Mark, SaveStatus } from "./types";

// The pill's 1px outline, once on each side, added to its content's width.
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
// Bold shows a letter, italic and underline a drawn glyph, so all three carry their name for a screen reader.
const MARKS: Record<Mark, [ReactNode, string?]> = {
  h2: ["H2"], h3: ["H3"], bold: ["B", "Bold"], italic: [<ItalicGlyph key="italic" />, "Italic"],
  underline: [<UnderlineGlyph key="underline" />, "Underline"],
  link: ["Link"], list: ["List"], quote: ["Quote"], clear: ["Clear"],
};
// The kinds of mark, each its own group: headings, inline, blocks, clear. A group with nothing passed is not drawn.
const MARK_GROUPS: Mark[][] = [["h2", "h3"], ["bold", "italic", "underline", "link"], ["list", "quote"], ["clear"]];

type ToolProps = {
  label: ReactNode;
  onPress: (event: MouseEvent<HTMLButtonElement>) => void;
  name?: string;
  pressed?: boolean;
  disabled?: boolean;
  // Set on a button that opens a menu: whether it is open.
  open?: boolean;
  // What it opens, when that is no menu: the emoji layer is a dialog.
  popup?: "menu" | "dialog";
  // An action rather than a plain tool is an inner pill: "editor-fill" is the primary (pink), "editor-line" the secondary.
  className?: string;
  button?: RefObject<HTMLButtonElement | null>;
};

// Disabled keeps focus and reads as 40 percent opacity, so it is aria-disabled and not the attribute.
export function Tool({ label, onPress, name, pressed, disabled, open, popup = "menu", className = "", button }: ToolProps) {
  return (
    <button
      ref={button}
      type="button"
      className={className ? `editor-btn ${className}` : "editor-btn"}
      aria-label={name}
      aria-pressed={pressed}
      aria-disabled={disabled || undefined}
      aria-haspopup={open === undefined ? undefined : popup}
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

type PillProps = {
  // The toolbar's accessible name.
  label: string;
  // The room the pill leaves the window at each side.
  margin: number;
  // What sits at the head of the pill, before the strip, and never scrolls: the parked edit dot.
  lead?: ReactNode;
  // The end that must stay readable, beside the strip: Publish.
  end?: ReactNode;
  children: ReactNode;
};

// The pill the pointer menu and the page tools share. Its controls scroll in a strip, and the end that must stay
// readable sits beside the strip, never over it.
export function Pill({ label, margin, lead, end, children }: PillProps) {
  const bar = useRef<HTMLDivElement>(null);
  const strip = useRef<HTMLDivElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const pinned = useRef<HTMLDivElement>(null);
  const head = useRef<HTMLDivElement>(null);
  // Which way the strip has more, for the chevron: "none" when it has none, or when its cell is too narrow to draw it.
  const [more, setMore] = useState<"none" | "left" | "right">("none");

  // The chevron pressed: the strip moves one strip's width the way it points, and the stylesheet's snap rests it on a
  // control's left edge. This is the one place script moves the strip (a phone had no other way to reach what was past it).
  // Forward it goes by what the strip now shows, which ends on a control's edge; back, by the most the strip can show.
  const back = useRef(0);
  const turn = () => {
    const box = strip.current;
    if (!box || more === "none") return;
    const smooth = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    box.scrollBy({ left: more === "right" ? box.clientWidth : -back.current, behavior: smooth ? "smooth" : "auto" });
  };

  // Script measures; CSS moves. The stylesheet snaps the strip's scroll to a control's left edge, and but for the chevron's
  // press never gets a scroll position from here. This reads the strip and its controls, and sets two things: the strip's width, so it ends on a
  // control's right edge, and which way the chevron points (data-more on the bar). The bar's own width follows its content
  // to the fraction, and the stylesheet moves it there over the pour.
  useEffect(() => {
    const widthOf = (element: HTMLElement | null) => element?.getBoundingClientRect().width ?? 0;
    const fit = () => {
      // A size change already queued when the bar folds away still calls in, with nothing left to read.
      if (!strip.current || !track.current || !bar.current) return;
      const box = strip.current;
      // The head counts with the pinned end: both stay beside the strip. Not drawn (touch), it has no width.
      const pinnedWidth = widthOf(pinned.current) + widthOf(head.current);
      const room = document.documentElement.clientWidth - 2 * margin - BORDER_PX - pinnedWidth;
      const origin = track.current!.getBoundingClientRect().left;
      // A control the stylesheet leaves out (the previews on a phone) has no box, and is not counted.
      const edges = [...track.current!.querySelectorAll(".editor-btn")].flatMap((control) => {
        const { left, right, width } = control.getBoundingClientRect();
        return width ? [[left - origin, right - origin]] : [];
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
      back.current = reach;
      const hint = room - width >= CHEVRON_PX;
      bar.current!.dataset.hint = hint ? "on" : "off";
      setMore(hint ? more : "none");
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
      {lead && (
        <div ref={head} className="editor-lead">
          {lead}
        </div>
      )}
      <div ref={strip} className="editor-scroll">
        <div ref={track} className="editor-track">
          {children}
        </div>
      </div>
      {/* Which way the strip has more, and a press takes it there. It fills what the strip leaves, against the pinned end.
          With no more either way it is blank bar fill and no control at all. */}
      {more === "none" ? (
        <span className="editor-more" aria-hidden="true">
          <CaretGlyph />
        </span>
      ) : (
        <button type="button" className="editor-more" aria-label={more === "left" ? "Earlier tools" : "More tools"} onClick={turn}>
          <span className="editor-label">
            <CaretGlyph />
          </span>
        </button>
      )}
      {end && (
        <div ref={pinned} className="editor-pinned">
          {end}
        </div>
      )}
    </div>
  );
}

// The tools of a selected element: the text, image and block modes of the pointer menu. The corner points are the one way
// to size an image.
export function ElementTools({
  mode,
  onAction,
  marks = [],
  activeMarks = [],
  emojiOpen = false,
  canMoveUp = true,
  canMoveDown = true,
  disabled = [],
  without = [],
  fixed = false,
  noImage = false,
  several = 0,
}: ElementToolsProps) {
  const act = (action: BarAction) => () => onAction(action);
  // Several blocks picked: they move together, a place at a time, and Duplicate says how many it takes.
  if (several > 1) {
    return (
      <Group>
        <Tool label={<UpGlyph />} name={`Move ${several} blocks up`} disabled={!canMoveUp} onPress={act("up")} />
        <Tool label={<DownGlyph />} name={`Move ${several} blocks down`} disabled={!canMoveDown} onPress={act("down")} />
        <Tool label={`Duplicate ${several} blocks`} onPress={act("duplicate")} />
      </Group>
    );
  }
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
              {/* Emoji rides with Link, after it. The stylesheet leaves it out on a touch screen, whose keyboard has
                  its own emoji key (docs/specs/emoji-picker.md). */}
              {shown.includes("link") && (
                <Tool label={<FaceGlyph />} name="Emoji" className="editor-emoji-tool" pressed={emojiOpen} open={emojiOpen} popup="dialog" onPress={act("emoji")} />
              )}
            </Group>
          ))}
      {/* A click in a text block always lands in its text, so the block's own tools ride along after the marks: the two
          move arrows (Bernardo, Dec 28, 2026: every block's menu has them, as a section header's does), Duplicate and
          Delete. Without them a pointer has no way to move, copy or delete the block.
          Text that is no block (the header's summary) passes them in `without`: a tool with nothing to act on is not shown. */}
      {mode === "text" && !(without.includes("duplicate") && without.includes("delete")) && (
        <Group>
          <Tool label={<UpGlyph />} name="Move up" disabled={!canMoveUp} onPress={act("up")} />
          <Tool label={<DownGlyph />} name="Move down" disabled={!canMoveDown} onPress={act("down")} />
          {!without.includes("duplicate") && <Tool label="Duplicate" onPress={act("duplicate")} />}
          {!without.includes("delete") && <Tool label="Delete" onPress={act("delete")} />}
        </Group>
      )}
      {mode === "image" && (
        <>
          <Group>
            <Tool label={noImage ? "Upload image" : "Replace image"} disabled={off("replace")} onPress={act("replace")} />
            <Tool label="Edit" disabled={off("edit")} onPress={act("edit")} />
            <Tool label="Alt text" disabled={off("alt")} onPress={act("alt")} />
          </Group>
          {!fixed && <Group>{edit}</Group>}
        </>
      )}
      {mode === "block" && (
        <>
          {!without.includes("settings") && (
            <Group>
              <Tool label="Settings" disabled={off("settings")} onPress={act("settings")} />
            </Group>
          )}
          <Group>{edit}</Group>
        </>
      )}
    </>
  );
}

type PageToolsProps = {
  device?: Device;
  canUndo?: boolean;
  canRedo?: boolean;
  // Whether the page menu under the Page button is open.
  pageOpen?: boolean;
  // Page alone, with no previews and no undo or redo.
  pageOnly?: boolean;
  // The whole site is locked to visitors: Page wears a small lock, and says so, until it is unlocked.
  siteLocked?: boolean;
  onAction: (action: BarAction) => void;
};

// The page tools: the previews, undo and redo, and Page. Publish and the save status sit at the pinned end.
export function PageTools({ onAction, device = "desktop", canUndo = false, canRedo = false, pageOpen = false, pageOnly = false, siteLocked = false }: PageToolsProps) {
  const act = (action: BarAction) => () => onAction(action);
  const page = (
    <Group>
      <Tool label={<>{siteLocked && <span className="editor-site-lock"><LockGlyph /></span>}Page<CaretGlyph /></>} name={siteLocked ? "Page, site locked" : undefined} open={pageOpen} onPress={act("page")} />
    </Group>
  );
  if (pageOnly) return page;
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
      {page}
    </>
  );
}

type PublishToolProps = {
  status?: SaveStatus;
  publishing?: boolean;
  saving?: boolean;
  // A publish that just went live: the button says Published, until the bar folds.
  done?: boolean;
  // What failed and waits for a retry. The button then says so, and a press calls `onRetry` with it.
  failed?: Failed;
  onRetry?: (failed: Failed) => void;
  // False gives Publish its disabled look, and pressing it fires nothing. Default true.
  canPublish?: boolean;
  // What a press publishes besides this page, as the button's words: "Publish with home" where another page's
  // waiting changes go along (Bernardo, Dec 28, 2026). Default: Publish.
  publishLabel?: string;
  // Given while a publish can still be stopped: Publishing then trades places with Stop, and a press on Stop calls it.
  onStop?: () => void;
  // The stop is on its way: the button says Stopping.
  stopping?: boolean;
  onAction: (action: BarAction) => void;
};

// A publish that can still be stopped shows Stop first, since the pointer is on the button that was just pressed
// (Bernardo, Dec 25, 2026). Stop holds while the pointer or keyboard focus is on it. Anywhere else it gives way to
// Publishing after this long, and on a touch screen at once on a tap outside; a tap on Publishing brings Stop back.
export const STOP_HOLD = 3000;
// How long after the press on Publish a click still counts as that press's double click.
const DOUBLE_CLICK = 600;

// Whether the button says Stop, and its press: the first on Publishing brings Stop, one on Stop stops.
function useStopFlip(button: RefObject<HTMLButtonElement | null>, on: boolean, published: RefObject<number>, onStop?: () => void) {
  const [armed, setArmed] = useState(true);
  const [was, setWas] = useState(on);
  if (on !== was) {
    setWas(on);
    if (on) setArmed(true);
  }
  useEffect(() => {
    const el = button.current;
    if (!on || !el) return;
    // A touch screen leaves :hover on whatever was tapped last, so only a pointer that can hover holds Stop.
    const hovered = () => window.matchMedia("(hover: hover)").matches && el.matches(":hover");
    const held = () => hovered() || el.matches(":focus-visible");
    const mouse = (then: () => void) => (event: PointerEvent) => event.pointerType === "mouse" && then();
    const enter = mouse(() => setArmed(true));
    const leave = mouse(() => !el.matches(":focus-visible") && setArmed(false));
    const focus = () => el.matches(":focus-visible") && setArmed(true);
    const blur = () => setArmed(false);
    const outside = (event: PointerEvent) => !el.contains(event.target as Node) && !el.matches(":focus-visible") && setArmed(false);
    const rest = armed ? window.setTimeout(() => !held() && setArmed(false), STOP_HOLD) : undefined;
    el.addEventListener("pointerenter", enter);
    el.addEventListener("pointerleave", leave);
    el.addEventListener("focus", focus);
    el.addEventListener("blur", blur);
    document.addEventListener("pointerdown", outside);
    return () => {
      clearTimeout(rest);
      el.removeEventListener("pointerenter", enter);
      el.removeEventListener("pointerleave", leave);
      el.removeEventListener("focus", focus);
      el.removeEventListener("blur", blur);
      document.removeEventListener("pointerdown", outside);
    };
  }, [button, on, armed]);
  // The second click of a double click on Publish lands on Stop, and stops nothing. A quick second tap on Stop itself,
  // after the first brought it back, still stops.
  const press = (event: MouseEvent<HTMLButtonElement>) => {
    if (event.detail > 1 && event.timeStamp - published.current < DOUBLE_CLICK) return;
    if (!armed) return setArmed(true);
    onStop?.();
  };
  return { armed, press };
}

// The bar's one action and the one place it says where the page stands. Primary, in pink, when a press publishes: Publish,
// Retry publish. Secondary, an outline, for the rest: Saving behind a ring, Publishing behind a dashed ring that turns,
// Published behind a check, Not saved · Retry behind a warning triangle. With `onStop`, Publishing can be stopped: the
// button says Stop behind a square, and both words share one box, so it keeps its width as they trade places.
// It stays one button throughout, so focus holds.
export function PublishTool({ onAction, status = "saved", publishing = false, saving = false, done = false, failed, onRetry, canPublish = true, onStop, stopping = false, publishLabel = "Publish" }: PublishToolProps) {
  const button = useRef<HTMLButtonElement>(null);
  const stoppable = publishing && !stopping && !!onStop;
  // When Publish was pressed, by the event's own clock.
  const published = useRef(-Infinity);
  const { armed, press } = useStopFlip(button, stoppable, published, onStop);
  if (stoppable) {
    return (
      <Tool
        button={button}
        name={armed ? "Stop publishing" : "Publishing. Press for Stop"}
        label={
          <span className="editor-flip">
            <span data-shown={armed || undefined}><StopGlyph />Stop</span>
            <span data-shown={!armed || undefined}><span className="editor-dot" data-shape="dashed" aria-hidden="true" />Publishing</span>
          </span>
        }
        onPress={press}
        className="editor-line editor-state"
      />
    );
  }
  const waiting: [string, ReactNode] | null = stopping
    ? ["Stopping", <span key="mark" className="editor-dot" data-shape="dashed" aria-hidden="true" />]
    : publishing
    ? ["Publishing", <span key="mark" className="editor-dot" data-shape="dashed" aria-hidden="true" />]
    : saving
      ? ["Saving", <span key="mark" className="editor-dot" data-shape="ring" aria-hidden="true" />]
      : done
        ? ["Published", <CheckGlyph key="mark" />]
        : null;
  if (waiting) return <Tool button={button} label={<>{waiting[1]}{waiting[0]}</>} disabled onPress={() => {}} className="editor-line editor-state" />;
  if (failed) {
    return (
      <Tool
        label={<><WarningGlyph />{failed === "publish" ? "Retry publish" : "Not saved · Retry"}</>}
        button={button}
        onPress={() => onRetry?.(failed)}
        className={failed === "publish" ? "editor-fill" : "editor-line"}
      />
    );
  }
  return <Tool button={button} label={publishLabel} disabled={status === "live" || !canPublish} onPress={(event) => (published.current = event.timeStamp, onAction("publish"))} className="editor-fill" />;
}
