"use client";

import { createUsePuck, useGetPuck, type ComponentConfig } from "@puckeditor/core";
import { createContext, use, useEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import { createPortal } from "react-dom";
import { AddBlockLine } from "../../components/editor/AddBlockLine";
import { BlockFrame, blockLabel } from "../../components/editor/BlockFrame";
import { BlockPicker } from "../../components/editor/BlockPicker";
import { labelWords } from "../../components/blocks/CaseStudyHeader";
import { labelsInUse } from "../content/labels";
import { DropStrip } from "../../components/editor/DropStrip";
import { RESIZABLE, type Placement } from "../content/layout";
import { aspectOf, DIVIDER_HEIGHT, EMBED_HEIGHT, MEDIA_HEIGHT, shapeOf, SPACER_HEIGHT, spaceOf, TEXT_HEIGHT, type Height } from "../../components/editor/heights";
import type { BlockType, CaseStudy } from "../content/schema";
import { isWidgetLink } from "../content/widgets";
import { COVER } from "../edit/pointer-yields";
import { HEADER, useUpload } from "./uploads";
import { archivoItalic } from "../../app/fonts/italic";
import { FitHeadline } from "../../components/FitHeadline";
import { Grain } from "../../components/Grain";
import { BackToTop } from "../../components/case/BackToTop";
import { CaseNeighbours } from "../../components/case/CaseNeighbours";
import { CaseShell } from "../../components/case/CaseShell";
import { kindredOf, neighboursOf, type Tagged } from "../../components/case/neighbours";
import { LabelPicker } from "./label-picker";
import { EDITOR_MAIN, studyArticle, type editorConfig, type HeaderSlots } from "./config";
import { NEW_BLOCKS } from "./new-blocks";
import { dropPlace, type Drop, type Resting } from "./reorder";

const usePuck = createUsePuck();
// The page's one zone: the root's.
const ROOT_ZONE = "root:default-zone";

/** A block's name in words: its frame's Tab stop and its "… selected" line. */
export const BLOCK_NAMES: Record<BlockType, string> = {
  SectionHeading: "Section heading",
  RichText: "Text",
  Image: "Image",
  Video: "Video",
  BeforeAfter: "Before / after",
  Embed: "Embed",
  Divider: "Divider",
  Spacer: "Spacer",
};

/** A stored picture's own shape, width over height (1 while it has no size yet). */
const own = (picture: unknown) => {
  const { width, height } = (picture ?? {}) as { width?: number; height?: number };
  return width && height ? width / height : 1;
};
type Keep = (height: number, width: number, props: Record<string, unknown>) => Record<string, number | undefined>;
/** A picture's frame: its shape, or nothing at the picture's own height, which brings the whole picture back. */
const media = (picture: string): { range: Height; keep: Keep } => ({ range: MEDIA_HEIGHT, keep: (height, width, props) => ({ shape: shapeOf(height, width, own(props[picture])) }) });
/** Text: a least height, or nothing (the frame asks for 0) once the words reach that far on their own. */
const text: { range: Height; keep: Keep } = { range: TEXT_HEIGHT, keep: (height) => ({ minHeight: height || undefined }) };

/**
 * Every block's corner points also set a height, and this is what each keeps of it: a Divider the room either side of its
 * rule, a Spacer its height, an Embed and a picture a shape (width over height, so it holds at every screen width), text
 * a least height. A value of undefined takes the field off the block.
 */
const TALL: Record<BlockType, { range: Height; keep: Keep }> = {
  Divider: { range: DIVIDER_HEIGHT, keep: (height) => ({ space: spaceOf(height) }) },
  Spacer: { range: SPACER_HEIGHT, keep: (height) => ({ height }) },
  Embed: { range: EMBED_HEIGHT, keep: (height, width) => ({ aspect: Math.min(10, Math.max(0.1, aspectOf(height, width))) }) },
  Image: media("image"),
  Video: media("poster"),
  BeforeAfter: media("before"),
  RichText: text,
  SectionHeading: text,
};

/** The picker lists the names in this order; a pick is read back to its type. */
const NAMES = Object.values(BLOCK_NAMES);
const typeOf = (name: string) => (Object.keys(BLOCK_NAMES) as BlockType[]).find((type) => BLOCK_NAMES[type] === name);

/**
 * The open layer, as the canvas sees it. `open` and `close`: for Esc, whichever layer it is. `picker`: the block whose
 * add line has its picker open, if one does, and `onPicker` opens one there (closing any other layer) or, with null,
 * closes it.
 */
export const OpenLayer = createContext<{ open: boolean; close: () => void; picker: string | null; onPicker: (id: string | null) => void }>({
  open: false,
  close: () => {},
  picker: null,
  onPicker: () => {},
});

type Place = { index: number; zone: string };

/** A block held by its handle: what was measured at the press, how far it has gone, and where it would land. */
type Carry = { zone: HTMLElement; view: Window; blocks: Resting[]; from: number; left: number; width: number; seam: number; scrolled: number; x: number; y: number; pointer: number | null; drop: Drop | null };
/** How near the window's top or bottom edge a held pointer starts the page scrolling, in px. */
const SCROLL_EDGE = 48;

/**
 * The add line under a block or the header, with its picker. A pick goes in just after the line, selected,
 * and its frame takes focus. Puck fills the new block's props from NEW_BLOCKS. `owner` names the line for the one
 * picker that may be open; `at` is the place the line sits after (null: the header, so the top of the blocks).
 */
function AddLine({ owner, at, after }: { owner: string; at: () => Place | null | undefined; after: RefObject<HTMLElement | null> }) {
  const dispatch = usePuck((s) => s.dispatch);
  const layer = use(OpenLayer);
  const open = layer.picker === owner;
  const pick = (picked: string) => {
    const type = typeOf(picked);
    const from = at();
    layer.onPicker(null);
    if (!type || from === undefined) return;
    const to = { index: from ? from.index + 1 : 0, zone: from?.zone ?? ROOT_ZONE };
    // The blocks' zone: the line's own, or, under the header, the one beside it.
    const here = after.current;
    const blocks = here?.closest("[data-puck-dropzone]") ?? here?.parentElement?.querySelector("[data-puck-dropzone]");
    dispatch({ type: "insert", componentType: type, destinationIndex: to.index, destinationZone: to.zone, recordHistory: false });
    dispatch({ type: "setUi", ui: { itemSelector: to }, recordHistory: true });
    // After the picker's own focus return to "+", which runs as it closes.
    requestAnimationFrame(() => blocks?.children[to.index]?.querySelector<HTMLElement>(".editor-pick")?.focus());
  };
  // Puck's delete hotkey looks for an open dialog on the host page only, so it misses the picker in the canvas: with
  // focus on the picker but outside its field, Backspace would delete the selected block. The field keeps its keys.
  // Heard on the block, not on a wrapper: the line is the block's own child, which is how the stylesheet finds it.
  useEffect(() => {
    const block = after.current;
    if (!open || !block) return;
    const keys = (event: KeyboardEvent) => {
      const target = event.target as Element;
      if (!target.closest(".editor-add") || target.tagName === "INPUT") return;
      if (event.key === "Backspace" || event.key === "Delete") event.preventDefault();
    };
    block.addEventListener("keydown", keys);
    return () => block.removeEventListener("keydown", keys);
  }, [open, after]);
  return (
    <AddBlockLine onAdd={() => layer.onPicker(open ? null : owner)} open={open}>
      {open && <BlockPicker types={NAMES} onPick={pick} onClose={() => layer.onPicker(null)} />}
    </AddBlockLine>
  );
}

/** Whether the study's cover is selected, and how to set it. The cover isn't a Puck item, so the chrome keeps this. */
export const HeaderState = createContext<{ selected: boolean; select: (on: boolean) => void }>({ selected: false, select: () => {} });

export { COVER };
type RootProps = CaseStudy["root"]["props"];
const YEARS = { min: 1990, max: 2100 };

/** The study's root props as they are now, and a change to them: one step in history, like any edit. */
function useRoot() {
  const getPuck = useGetPuck();
  const dispatch = usePuck((s) => s.dispatch);
  const now = () => getPuck().appState.data.root.props as RootProps;
  return { now, set: (change: Partial<RootProps>) => dispatch({ type: "replaceRoot", root: { props: { ...now(), ...change } } }) };
}

/**
 * The year, typed in place. It is a number in the content, so Puck's inline text field can't hold it: this one keeps what
 * is typed until the field is left, then stores a whole year in range, or shows the stored year again.
 */
function YearField({ year }: { year: number }) {
  const root = useRoot();
  return (
    <span
      contentEditable="plaintext-only"
      suppressContentEditableWarning
      role="textbox"
      aria-label="Year"
      inputMode="numeric"
      onKeyDown={(event) => event.key === "Enter" && (event.preventDefault(), event.currentTarget.blur())}
      onBlur={(event) => {
        const typed = event.currentTarget.textContent?.trim() ?? "";
        const next = Number(typed);
        if (/^\d{4}$/.test(typed) && next >= YEARS.min && next <= YEARS.max && next !== year) root.set({ year: next });
        else event.currentTarget.textContent = String(year);
      }}
    >
      {year}
    </span>
  );
}

/** Says a change to the hero's numbers aloud, from the header's one status line, which outlives the cell that changed. */
const say = (from: Element, words: string) => {
  const status = from.closest(".editor-block")?.parentElement?.querySelector("[data-hero-status]");
  if (status) status.textContent = words;
};

/** "Add a highlight", the hero's last cell while it has fewer than 3: an empty number goes in, and the caret into its value. */
function AddMetric() {
  const root = useRoot();
  return (
    <button
      type="button"
      onClick={(event) => {
        const header = event.currentTarget.closest(".case-header");
        const metrics = [...(root.now().metrics ?? []), { value: "", label: "" }];
        root.set({ metrics });
        say(event.currentTarget, `Highlight ${metrics.length} added`);
        // Once the new cell is drawn. Puck's field can't take focus until it is hovered, so it is told it is, for the
        // moment it takes the caret.
        setTimeout(() => {
          const field = header?.querySelectorAll<HTMLElement>("dd [contenteditable]")[metrics.length - 1];
          field?.dispatchEvent(new MouseEvent("mouseover", { bubbles: true }));
          setTimeout(() => {
            field?.focus();
            field?.dispatchEvent(new MouseEvent("mouseout", { bubbles: true }));
          }, 50);
        }, 50);
      }}
    >
      Add a highlight
    </button>
  );
}

/**
 * A number's small remove control. The last one removed leaves the field out of the study. Focus goes to the next
 * number's control, or to "Add a highlight" after the last.
 */
function RemoveMetric({ index }: { index: number }) {
  const root = useRoot();
  return (
    <button
      type="button"
      aria-label={`Remove highlight ${index + 1}`}
      onClick={(event) => {
        const header = event.currentTarget.closest(".case-header");
        const metrics = (root.now().metrics ?? []).filter((_, at) => at !== index);
        root.set({ metrics: metrics.length ? metrics : undefined });
        say(event.currentTarget, `Highlight ${index + 1} removed`);
        setTimeout(() => (header?.querySelectorAll<HTMLElement>(".editor-metric-remove button")[index] ?? header?.querySelector<HTMLElement>(".case-add-metric button"))?.focus(), 50);
      }}
    >
      ×
    </button>
  );
}

/**
 * The labels' line on the canvas (Bernardo, Dec 25, 2026): the labels as they show, or "Add a label" where the public
 * page draws nothing. A press opens the picker under it: the labels other studies carry to tick, and a field for a new
 * one. Emptied, the field is left out of the study.
 */
function LabelSlot({ labels }: { labels: readonly string[] }) {
  const root = useRoot();
  const { slug, studies } = use(EditorIndex);
  const [open, setOpen] = useState(false);
  return (
    <div className="case-labels editor-label-slot">
      <button type="button" className="editor-label-btn" aria-haspopup="dialog" aria-expanded={open} aria-label={labels.length ? `Labels: ${labels.join(", ")}` : undefined} onClick={() => setOpen(!open)}>
        {labels.length ? labelWords(labels) : "Add a label"}
      </button>
      {open && (
        <LabelPicker
          value={labels}
          known={labelsInUse(studies.filter((study) => study.slug !== slug).map((study) => study.labels))}
          onChange={(next) => root.set({ labels: next.length ? next : undefined })}
          onClose={() => setOpen(false)}
        />
      )}
    </div>
  );
}

/** What the canvas adds to the header: see HeaderSlots. */
const headerSlots = (year: number, numbers: number, labels: readonly string[]): HeaderSlots => ({
  labelSlot: <LabelSlot labels={labels} />,
  frame: (header) => <HeaderFrame>{header}</HeaderFrame>,
  headline: (title) => <FitHeadline>{title}</FitHeadline>,
  year: <YearField key={year} year={year} />,
  addMetric: numbers < 3 ? <AddMetric /> : undefined,
  removeMetric: (index) => <RemoveMetric index={index} />,
});

/**
 * The study's header on the canvas, with the add line under it that puts a block first (an empty page's one way in). Its
 * layout is fixed: the header itself is never selected and has no tools. Its words are typed where they sit, and its
 * cover is selected by a click (or from the frame's Tab stop) for Replace image and Alt text. A press anywhere but the
 * cover lets it go; selecting a block does too, in the chrome.
 */
function HeaderFrame({ children }: { children: ReactNode }) {
  const { selected, select } = use(HeaderState);
  // The cover on its way up, from the cover's settings: the line is drawn on the header's frame.
  const coverUpload = useUpload(HEADER);
  const layer = use(OpenLayer);
  const wrap = useRef<HTMLDivElement>(null);
  // What the last click landed on: the kit's frame reports a click anywhere on the header, and only the cover counts.
  const clicked = useRef<Element | null>(null);
  useEffect(() => {
    const cover = wrap.current?.querySelector(COVER);
    cover?.toggleAttribute("data-edit-selected", selected);
    if (!selected) return;
    const doc = wrap.current?.ownerDocument;
    // With the iframe off (walks) the canvas is this page: the bar and its layers aren't "elsewhere".
    const away = (event: PointerEvent) => {
      const target = event.target as Element;
      if (target !== cover && !target.closest?.(".editor-pointer, .editor-chip-wrap")) select(false);
    };
    // Esc closes the open layer first, then lets the cover go.
    const esc = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.defaultPrevented) return;
      if (layer.open) layer.close();
      else select(false);
    };
    doc?.addEventListener("pointerdown", away);
    doc?.addEventListener("keydown", esc);
    return () => {
      doc?.removeEventListener("pointerdown", away);
      doc?.removeEventListener("keydown", esc);
    };
  }, [selected, select, layer]);
  return (
    <div ref={wrap} onClickCapture={(event) => void (clicked.current = event.target as Element)} onClick={(event) => event.stopPropagation()}>
      {/* Puck keeps an empty zone open as a drop target. Nothing drops here (blocks move by their handles), so the
          blocks start right under the header's add line. */}
      {/* A running player is another window: a press on it would reach neither its block nor the editor, so the block
          couldn't be chosen there and a press on it wouldn't let go of another. On the canvas it takes none. */}
      {/* Anton's tall glyphs reach above the headline's line box, over the eyebrow: lifted, the eyebrow's fields take their
          own clicks. An empty company or role shows a faint stand-in, so there is something to click and type into. */}
      <style>
        {"[data-puck-dropzone][data-puck-dropzone] { min-height: 0; } .editor-block iframe { pointer-events: none; } .case-eyebrow { position: relative; z-index: 1; } .editor-label-slot { position: relative; z-index: 2; }" +
          " .case-eyebrow [contenteditable] { display: inline-block; min-width: 2ch; } .case-eyebrow [contenteditable]:empty::before { opacity: 0.4; }" +
          ' .case-eyebrow > span:nth-child(1) [contenteditable]:empty::before { content: "Company"; } .case-eyebrow > span:nth-child(3) [contenteditable]:empty::before { content: "Role"; }'}
      </style>
      <BlockFrame
        fixed
        label="Cover image"
        progress={coverUpload}
        after={<AddLine owner="header" at={() => null} after={wrap} />}
        onSelect={() => {
          const on = clicked.current;
          if (on?.matches(`${COVER}, .editor-pick`)) select(true);
        }}
      >
        {children}
      </BlockFrame>
      <p className="sr-only" role="status" data-hero-status />
    </div>
  );
}

/**
 * One block in the kit's frame, selected through Puck. The outer div keeps the block's clicks from Puck's preview,
 * which deselects on any click that reaches it.
 */
function Framed({ id, type, name, placement, resizable, children }: { id: string; type: BlockType; name: string; placement?: Placement; resizable: boolean; children: ReactNode }) {
  const selected = usePuck((s) => s.selectedItem?.props.id === id);
  const count = usePuck((s) => s.appState.data.content.length);
  // The frame's name tells same-type blocks apart: by alt text, or by place among its type. Worked out each render,
  // since a move changes the numbers.
  const label = usePuck((s) => {
    const same = s.appState.data.content.filter((block) => block.type === type);
    const own = same.findIndex((block) => block.props.id === id);
    // Only an image block carries alt text of its own (image.alt).
    const alt = (same[own]?.props as { image?: { alt?: string } } | undefined)?.image?.alt;
    return blockLabel(name, { alt, index: own + 1, total: same.length });
  });
  const ownHeight = usePuck((s) => type === "Embed" && isWidgetLink(String((s.appState.data.content.find((block) => block.props.id === id)?.props as { url?: unknown } | undefined)?.url ?? "")));
  const dispatch = usePuck((s) => s.dispatch);
  const selectorOf = usePuck((s) => s.getSelectorForId);
  // An upload from this block's settings, while it runs: the frame draws the progress line on the block.
  const uploading = useUpload(id);
  const layer = use(OpenLayer);
  const wrap = useRef<HTMLDivElement>(null);
  // How far the handle has carried the block, while held: drawn from state, dropped from the ref, which the last move
  // has always reached even when its render hasn't.
  const [lift, setLift] = useState<{ x: number; y: number } | null>(null);
  // The carry, from the press: the blocks at rest, the zone they sit in, where the pointer is and where the block would
  // land if let go now. The strip shows that place (docs/specs/drag-beside.md).
  const carry = useRef<Carry | null>(null);
  const [strip, setStrip] = useState<{ zone: HTMLElement; seam: number; drop: Drop } | null>(null);
  const getPuck = useGetPuck();
  // A point held by the pointer: its moves write the columns as they go, and letting go makes them one step in history.
  const resizing = useRef<"held" | "moved" | null>(null);

  // Columns from a point: dragged (recorded when let go) or a key (a step each press). Only text, images and videos
  // keep them: the schema has no room for the others.
  const resize = (columns: Placement) => {
    const at = selectorOf(id);
    const block = at && getPuck().getItemBySelector(at);
    if (!resizable || !at || !block) return;
    if (resizing.current) resizing.current = "moved";
    // Kept in the schema's range whatever the frame measured, so a draft always saves.
    const start = Math.min(12, Math.max(1, Math.round(columns.start)));
    const span = Math.min(13 - start, Math.max(1, Math.round(columns.span)));
    dispatch({
      type: "replace",
      destinationIndex: at.index,
      destinationZone: at.zone,
      data: { ...block, props: { ...block.props, placement: { start, span } } },
      recordHistory: !resizing.current,
    });
  };
  // A height from a point, dragged or stepped by a key, recorded like the columns. The frame can ask for columns and a
  // height in one pointer move, so the block is read fresh here and neither write undoes the other.
  // An Embed that runs a widget has no height to set: the widget says how tall it is. Its points keep the columns.
  const tall = ownHeight ? undefined : TALL[type];
  const resizeHeight = (height: number, width: number) => {
    const at = selectorOf(id);
    const block = at && getPuck().getItemBySelector(at);
    if (!tall || !at || !block) return;
    if (resizing.current) resizing.current = "moved";
    const kept: typeof block.props = { ...block.props, ...tall.keep(height, width, block.props) };
    for (const [name, value] of Object.entries(kept)) if (value === undefined) delete (kept as Record<string, unknown>)[name];
    dispatch({
      type: "replace",
      destinationIndex: at.index,
      destinationZone: at.zone,
      data: { ...block, props: kept },
      recordHistory: !resizing.current,
    });
  };
  const letGo = () => {
    if (resizing.current === "moved") dispatch({ type: "setUi", ui: { itemSelector: selectorOf(id) }, recordHistory: true });
    resizing.current = null;
  };

  // A new place in page order, new columns, or both: one step in history. Puck's selection is a place, not a block: it
  // follows the block to where it went, and as Puck's own drop does it, the step is recorded with the selection moved.
  const moveTo = (to: number, columns?: Placement) => {
    const from = selectorOf(id);
    const block = from && getPuck().getItemBySelector(from);
    if (!from || !block || to < 0 || to >= count) return;
    const now = (block.props as { placement?: Placement }).placement;
    const placed = resizable && columns !== undefined && (columns.start !== now?.start || columns.span !== now?.span);
    if (to === from.index && !placed) return;
    if (placed) dispatch({ type: "replace", destinationIndex: from.index, destinationZone: from.zone, data: { ...block, props: { ...block.props, placement: columns } }, recordHistory: false });
    if (to !== from.index) dispatch({ type: "move", sourceIndex: from.index, sourceZone: from.zone, destinationIndex: to, destinationZone: from.zone, recordHistory: false });
    dispatch({ type: "setUi", ui: { itemSelector: { index: to, zone: from.zone } }, recordHistory: true });
  };

  // The press: every block measured at rest, from the zone's top left, so the page scrolling under a carry changes nothing.
  const lifted = () => {
    const zone = wrap.current?.parentElement;
    const view = zone?.ownerDocument.defaultView;
    if (!zone || !view) return;
    const items = [...zone.children].filter((el) => el.querySelector(":scope > .editor-block"));
    const content = getPuck().appState.data.content;
    const frame = zone.getBoundingClientRect();
    const blocks: Resting[] = items.map((el, index) => {
      const box = el.getBoundingClientRect();
      const block = content[index];
      return { top: box.top - frame.top, bottom: box.bottom - frame.top, placement: (block?.props as { placement?: Placement } | undefined)?.placement, pairs: (RESIZABLE as readonly string[]).includes(block?.type ?? "") };
    });
    // The block as it is seen: the kit's pick button lies over it. A text with no columns stored fills a whole row of
    // the grid but is seen on the reading columns, and a carry keeps that width.
    const own = (wrap.current!.querySelector(":scope > .editor-block > .editor-pick") ?? wrap.current!.querySelector(":scope > .editor-block"))!.getBoundingClientRect();
    carry.current = { zone, view, blocks, from: items.indexOf(wrap.current!), left: own.left - frame.left, width: own.width, seam: frame.width / 12, scrolled: view.scrollY, x: 0, y: 0, pointer: null, drop: null };
    setLift({ x: 0, y: 0 });
  };
  // Each move, and each step the page scrolls under a held block: how far it is from where it rested, and where it would land.
  const carried = (y = carry.current?.y ?? 0, x = carry.current?.x ?? 0) => {
    const held = carry.current;
    if (!held) return;
    Object.assign(held, { x, y });
    const far = { x, y: y + held.view.scrollY - held.scrolled };
    const own = held.blocks[held.from];
    // Sideways only past half a column, and only on a canvas wide enough to have columns.
    const sideways = Math.abs(far.x) > held.seam / 2 && held.view.innerWidth >= 768;
    held.drop = dropPlace(held.blocks, held.from, { y: (own.top + own.bottom) / 2 + far.y, start: sideways ? Math.round((held.left + far.x) / held.seam) + 1 : undefined }, { start: Math.round(held.left / held.seam) + 1, span: Math.round(held.width / held.seam) });
    setLift(far);
    setStrip({ zone: held.zone, seam: held.seam, drop: held.drop });
  };
  // Let go: the block goes where the strip was. A cancel (the kit reports no distance first) writes nothing.
  const drop = () => {
    const held = carry.current;
    carry.current = null;
    setLift(null);
    setStrip(null);
    if (held?.drop && (held.x || held.y || held.view.scrollY !== held.scrolled)) moveTo(held.drop.index, held.drop.placement);
  };
  // Held near the window's top or bottom edge, the page scrolls under the block, faster the nearer the edge, so a long
  // study can be laid out by drag. With reduced motion it goes a step at a time.
  const carrying = lift !== null;
  useEffect(() => {
    const view = carry.current?.view;
    if (!carrying || !view) return;
    const still = view.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let [frame, last] = [0, 0];
    const tick = (now: number) => {
      frame = view.requestAnimationFrame(tick);
      const at = carry.current?.pointer;
      if (at === null || at === undefined) return;
      const past = at < SCROLL_EDGE ? at - SCROLL_EDGE : at > view.innerHeight - SCROLL_EDGE ? at - (view.innerHeight - SCROLL_EDGE) : 0;
      if (!past || (still && now - last < 250)) return;
      last = now;
      const before = view.scrollY;
      view.scrollBy(0, still ? Math.sign(past) * SCROLL_EDGE : Math.max(-16, Math.min(16, past / 3)));
      if (view.scrollY !== before) carried();
    };
    frame = view.requestAnimationFrame(tick);
    return () => view.cancelAnimationFrame(frame);
  }, [carrying]);

  // Left and Right on the handle: the start one column that way, the span kept, nothing at the grid's edge.
  const shift = (direction: "left" | "right") => {
    const el = wrap.current?.querySelector(":scope > .editor-block");
    const zone = wrap.current?.parentElement;
    if (!el || !zone) return;
    const [box, frame] = [el.getBoundingClientRect(), zone.getBoundingClientRect()];
    const seam = frame.width / 12;
    const span = Math.max(1, Math.round(box.width / seam));
    const start = Math.round((box.left - frame.left) / seam) + 1 + (direction === "left" ? -1 : 1);
    if (start < 1 || start + span > 13) return;
    moveTo(selectorOf(id)?.index ?? 0, { start, span });
    requestAnimationFrame(() => wrap.current?.querySelector<HTMLElement>(".editor-handle")?.focus());
  };

  const look = { opacity: 1 };
  return (
    <div
      ref={wrap}
      onClick={(event) => event.stopPropagation()}
      // The drop zone's child: where the site's grid places the block on the canvas (docs/specs/resize.md).
      data-start={placement?.start}
      data-span={placement?.span}
      onPointerDownCapture={(event) => void (resizing.current = (event.target as Element).closest(".editor-point") ? "held" : null)}
      onPointerMoveCapture={(event) => void (carry.current && (carry.current.pointer = event.clientY))}
      onPointerUpCapture={letGo}
      onPointerCancelCapture={letGo}
      // The point went (Esc mid-drag): the gesture ends there too.
      onLostPointerCaptureCapture={letGo}
      // Puck's stylesheet hides a drop zone's children that aren't its own wrappers: this one is shown.
      style={lift === null ? look : { ...look, position: "relative", zIndex: 1, transform: `translate(${lift.x}px, ${lift.y}px)` }}
    >
      <BlockFrame
        selected={selected}
        label={label}
        progress={uploading}
        start={placement?.start}
        span={placement?.span}
        resizable={resizable}
        after={<AddLine owner={id} at={() => selectorOf(id)} after={wrap} />}
        onSelect={() => dispatch({ type: "setUi", ui: { itemSelector: selectorOf(id) } })}
        // The kit's Esc contract: an open layer closes first and the block stays selected.
        onDeselect={() => {
          if (!layer.open) return dispatch({ type: "setUi", ui: { itemSelector: null }, recordHistory: false });
          layer.close();
          return false;
        }}
        onResize={resize}
        height={tall?.range}
        onResizeHeight={resizeHeight}
        onMove={(direction) => {
          moveTo((selectorOf(id)?.index ?? 0) + (direction === "up" ? -1 : 1));
          // A focused element the move carries through the DOM loses focus: the handle takes it back, so Up and Down
          // keep working and Esc still reaches the frame.
          requestAnimationFrame(() => wrap.current?.querySelector<HTMLElement>(".editor-handle")?.focus());
        }}
        onShift={shift}
        onDragStart={lifted}
        onDrag={carried}
        onDragEnd={drop}
      >
        {children}
      </BlockFrame>
      {/* The strip is the zone's child, placed from its top left. No box of its own: it adds no row to the grid. */}
      {strip &&
        createPortal(
          <div style={{ display: "contents" }}>
            <DropStrip
              box={{ top: strip.drop.strip.top, left: (strip.drop.strip.start - 1) * strip.seam, width: strip.drop.strip.span * strip.seam, height: strip.drop.strip.height }}
              label={`Columns ${strip.drop.strip.start} to ${strip.drop.strip.start + strip.drop.strip.span - 1}`}
            />
          </div>,
          strip.zone,
        )}
    </div>
  );
}

type EditorConfig = typeof editorConfig;

/** A study in the editor's index, with the labels it carries: the label picker offers them. */
export type Indexed = Tagged & { labels?: readonly string[] };

/** The study being edited and the editor's index in order, hidden studies too. */
export const EditorIndex = createContext<{ slug: string; studies: readonly Indexed[] }>({ slug: "", studies: [] });

/**
 * The end of a case study in the canvas, as the public page's layout draws it: the smart pair, or Previous and Next for
 * a study with no tags. It reads the editor's index, so a hidden study has rows and is reached by rows, and it takes this
 * study's title and tags from what is on screen. Not blocks: nothing selects, drags or edits the rows.
 */
function CaseEnd({ title, tags }: { title: string; tags: readonly string[] }) {
  const { slug, studies } = use(EditorIndex);
  const order = studies.map((study) => (study.slug === slug ? { slug, title, tags } : study));
  const kindred = kindredOf(order, slug);
  return <CaseNeighbours editing {...(kindred.different ? kindred : neighboursOf(order, slug))} />;
}

/**
 * Every block framed, with an add line under it. `inline` hands each block Puck's drag ref, which is never attached: Puck then adds no wrapper,
 * overlay, click listener or drag of its own, and the frame is the one wrapper.
 */
export function withFrames(config: EditorConfig): EditorConfig {
  const framed = (type: BlockType, component: ComponentConfig) => {
    const Render = component.render;
    return {
      ...component,
      defaultProps: NEW_BLOCKS[type],
      inline: true,
      render: (props: Parameters<typeof Render>[0]) => (
        <Framed id={props.id} type={type} name={BLOCK_NAMES[type]} placement={(props as { placement?: Placement }).placement} resizable={(RESIZABLE as readonly string[]).includes(type)}>
          <Render {...props} />
        </Framed>
      ),
    };
  };
  // Each block's own props pass through untouched, so the loop can treat them alike.
  const blocks = Object.entries(config.components as Record<BlockType, ComponentConfig>);
  const components = Object.fromEntries(blocks.map(([type, component]) => [type, framed(type as BlockType, component)]));
  type RootRender = NonNullable<NonNullable<EditorConfig["root"]>["render"]>;
  const root = {
    ...config.root,
    render: (props: Parameters<RootRender>[0]) => (
      <>
        {/* The page's paper: the site layout lays it under every public page, and the canvas is that page. */}
        <Grain />
        {/* The site's bar and footer, as the public page's layout draws them: the page does not change when editing
            starts (docs/specs/edit-frame.md). They are not blocks: nothing selects, drags or edits them. */}
        <CaseShell editing>
          <main className={`${EDITOR_MAIN} ${archivoItalic.variable}`}>
            {studyArticle(props, headerSlots(Number(props.year), (props.metrics ?? []).length, props.labels ?? []))}
            <CaseEnd title={props.title ?? ""} tags={props.tags ?? []} />
          </main>
          <BackToTop />
        </CaseShell>
      </>
    ),
  };
  return { ...config, root, components: components as unknown as EditorConfig["components"] };
}
