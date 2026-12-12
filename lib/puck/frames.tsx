"use client";

import { createUsePuck, useGetPuck, type ComponentConfig } from "@puckeditor/core";
import { createContext, use, useEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import { AddBlockLine } from "../../components/editor/AddBlockLine";
import { BlockFrame } from "../../components/editor/BlockFrame";
import { BlockPicker } from "../../components/editor/BlockPicker";
import { RESIZABLE, type Placement } from "../content/layout";
import type { BlockType } from "../content/schema";
import { archivoItalic } from "../../app/fonts/italic";
import { EDITOR_MAIN, studyArticle, type editorConfig } from "./config";
import { NEW_BLOCKS } from "./new-blocks";
import { dropIndex } from "./reorder";

const usePuck = createUsePuck();
// The page's one zone: the root's.
const ROOT_ZONE = "root:default-zone";

/** A block's name in words: its frame's Tab stop and its "… selected" line. */
export const BLOCK_NAMES: Record<BlockType, string> = {
  SectionHeading: "Section heading",
  RichText: "Text",
  Image: "Image",
  Gallery: "Gallery",
  Video: "Video",
  BeforeAfter: "Before / after",
  Quote: "Quote",
  Metrics: "Metrics",
  Divider: "Divider",
  Spacer: "Spacer",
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

// The header keeps its place: its points draw but set nothing.
const noResize = () => {};

/**
 * The add line under a block or the header, with its picker. A pick goes in just after the line, selected,
 * and its frame takes focus. Puck fills the new block's props from NEW_BLOCKS. `owner` names the line for the one
 * picker that may be open; `at` is the place the line sits after (null: the header, so the top of the blocks).
 */
function AddLine({ owner, at, after }: { owner: string; at: () => Place | null | undefined; after: RefObject<HTMLElement | null> }) {
  const dispatch = usePuck((s) => s.dispatch);
  const layer = use(OpenLayer);
  const open = layer.picker === owner;
  const line = useRef<HTMLDivElement>(null);
  // How the picker last closed. The kit gives focus back through the host page's document, which in the canvas iframe
  // is the iframe itself: so focus comes back to "+" here, unless a pick (its block takes it), Tab (focus moves on),
  // another layer (the page menu) took over, or focus is already somewhere (a caret in another block's text).
  const leaving = useRef<"pick" | "tab" | null>(null);
  const wasOpen = useRef(open);
  useEffect(() => {
    if (wasOpen.current && !open && !leaving.current && !layer.open) {
      requestAnimationFrame(() => {
        const doc = line.current?.ownerDocument;
        if (doc && doc.activeElement !== doc.body) return;
        line.current?.querySelector<HTMLElement>(".editor-add-btn")?.focus();
      });
    }
    wasOpen.current = open;
    leaving.current = null;
  }, [open, layer.open]);
  const pick = (picked: string) => {
    leaving.current = "pick";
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
  return (
    // No box of its own: the line still lays itself over the block's lower edge.
    <div
      ref={line}
      style={{ display: "contents" }}
      onKeyDownCapture={(event) => event.key === "Tab" && (leaving.current = "tab")}
      // Puck's delete hotkey looks for an open dialog on the host page only, so it misses the picker in the canvas: with
      // focus on the picker but outside its field, Backspace would delete the selected block. The field keeps its keys.
      onKeyDown={(event) => {
        const field = (event.target as Element).tagName === "INPUT";
        if (open && !field && (event.key === "Backspace" || event.key === "Delete")) event.preventDefault();
      }}
    >
      <AddBlockLine onAdd={() => layer.onPicker(open ? null : owner)} open={open}>
        {open && <BlockPicker types={NAMES} onPick={pick} onClose={() => layer.onPicker(null)} />}
      </AddBlockLine>
    </div>
  );
}

/** Whether the study's header is selected, and how to set it. The header isn't a Puck item, so the chrome keeps this. */
export const HeaderState = createContext<{ selected: boolean; select: (on: boolean) => void }>({ selected: false, select: () => {} });

const nothing = () => {};

/**
 * The study's header in a frame, with the add line under it that puts a block first (an empty page's one way in). It
 * doesn't move or resize: the handle and points draw but do nothing (a kit ask). A press anywhere else on the canvas lets
 * it go; selecting a block does too, in the chrome.
 */
function HeaderFrame({ children }: { children: ReactNode }) {
  const header = use(HeaderState);
  const layer = use(OpenLayer);
  const wrap = useRef<HTMLDivElement>(null);
  const { selected, select } = header;
  useEffect(() => {
    if (!selected) return;
    const doc = wrap.current?.ownerDocument;
    // With the iframe off (walks) the canvas is this page: the bar and its layers aren't "elsewhere".
    const away = (event: PointerEvent) => {
      const target = event.target as Element;
      if (!wrap.current?.contains(target) && !target.closest?.(".editor-bar-wrap")) select(false);
    };
    doc?.addEventListener("pointerdown", away);
    return () => doc?.removeEventListener("pointerdown", away);
  }, [selected, select]);
  return (
    <div ref={wrap} onClick={(event) => event.stopPropagation()}>
      {/* Puck keeps an empty zone open as a drop target. Nothing drops here (blocks move by their handles), so the
          blocks start right under the header's add line. */}
      <style>{"[data-puck-dropzone][data-puck-dropzone] { min-height: 0; }"}</style>
      <BlockFrame
        selected={selected}
        label="Case study header"
        after={<AddLine owner="header" at={() => null} after={wrap} />}
        onSelect={() => select(true)}
        onDeselect={() => {
          if (!layer.open) return select(false);
          layer.close();
          return false;
        }}
        onResize={noResize}
        onMove={nothing}
        onDragStart={nothing}
        onDrag={nothing}
        onDragEnd={nothing}
      >
        {children}
      </BlockFrame>
    </div>
  );
}

/**
 * One block in the kit's frame, selected through Puck. The outer div keeps the block's clicks from Puck's preview,
 * which deselects on any click that reaches it.
 */
function Framed({ id, name, placement, resizable, children }: { id: string; name: string; placement?: Placement; resizable: boolean; children: ReactNode }) {
  const selected = usePuck((s) => s.selectedItem?.props.id === id);
  const count = usePuck((s) => s.appState.data.content.length);
  const first = usePuck((s) => s.getSelectorForId(id)?.index === 0);
  const dispatch = usePuck((s) => s.dispatch);
  const selectorOf = usePuck((s) => s.getSelectorForId);
  const layer = use(OpenLayer);
  const wrap = useRef<HTMLDivElement>(null);
  // How far the handle has carried the block, while held: drawn from state, dropped from the ref, which the last move
  // has always reached even when its render hasn't.
  const [lift, setLift] = useState<number | null>(null);
  const carried = useRef(0);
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
  const letGo = () => {
    if (resizing.current === "moved") dispatch({ type: "setUi", ui: { itemSelector: selectorOf(id) }, recordHistory: true });
    resizing.current = null;
  };

  const moveTo = (to: number) => {
    const from = selectorOf(id);
    if (!from || to === from.index || to < 0 || to >= count) return;
    // Puck's selection is a place, not a block: it follows the block to where it went. As Puck's own drop does it, the
    // step is recorded with the selection already moved.
    dispatch({ type: "move", sourceIndex: from.index, sourceZone: from.zone, destinationIndex: to, destinationZone: from.zone, recordHistory: false });
    dispatch({ type: "setUi", ui: { itemSelector: { index: to, zone: from.zone } }, recordHistory: true });
  };

  // Let go: the place its middle was carried to, among the blocks as they stand (this one less the lift).
  const drop = () => {
    const blocks = [...wrap.current!.parentElement!.children].filter((el) => el.querySelector(":scope > .editor-block"));
    const from = blocks.indexOf(wrap.current!);
    const middles = blocks.map((el, index) => {
      const box = el.getBoundingClientRect();
      return box.top + box.height / 2 - (index === from ? lift ?? 0 : 0);
    });
    setLift(null);
    moveTo(dropIndex(middles, from, carried.current));
  };

  // Puck's drop zone stacks blocks in one div, outside the article's flex gap, so each block after the first keeps the
  // gap itself, as a margin. A divider's negative margins fold into it as they do into the gap on the public page.
  const look = { opacity: 1, marginTop: first ? undefined : "var(--block-gap)" };
  return (
    <div
      ref={wrap}
      onClick={(event) => event.stopPropagation()}
      // The drop zone's child: where the site's grid places the block on the canvas (docs/specs/resize.md).
      data-start={placement?.start}
      data-span={placement?.span}
      onPointerDownCapture={(event) => void (resizing.current = (event.target as Element).closest(".editor-point") ? "held" : null)}
      onPointerUpCapture={letGo}
      onPointerCancelCapture={letGo}
      // The point went (Esc mid-drag): the gesture ends there too.
      onLostPointerCaptureCapture={letGo}
      // Puck's stylesheet hides a drop zone's children that aren't its own wrappers: this one is shown.
      style={lift === null ? look : { ...look, position: "relative", zIndex: 1, transform: `translateY(${lift}px)` }}
    >
      <BlockFrame
        selected={selected}
        label={name}
        start={placement?.start}
        span={placement?.span}
        after={<AddLine owner={id} at={() => selectorOf(id)} after={wrap} />}
        onSelect={() => dispatch({ type: "setUi", ui: { itemSelector: selectorOf(id) } })}
        // The kit's Esc contract: an open layer closes first and the block stays selected.
        onDeselect={() => {
          if (!layer.open) return dispatch({ type: "setUi", ui: { itemSelector: null }, recordHistory: false });
          layer.close();
          return false;
        }}
        onResize={resize}
        onMove={(direction) => {
          moveTo((selectorOf(id)?.index ?? 0) + (direction === "up" ? -1 : 1));
          // A focused element the move carries through the DOM loses focus: the handle takes it back, so Up and Down
          // keep working and Esc still reaches the frame.
          requestAnimationFrame(() => wrap.current?.querySelector<HTMLElement>(".editor-handle")?.focus());
        }}
        onDragStart={() => setLift((carried.current = 0))}
        onDrag={(distance) => setLift((carried.current = distance))}
        onDragEnd={drop}
      >
        {children}
      </BlockFrame>
    </div>
  );
}

type EditorConfig = typeof editorConfig;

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
        <Framed id={props.id} name={BLOCK_NAMES[type]} placement={(props as { placement?: Placement }).placement} resizable={(RESIZABLE as readonly string[]).includes(type)}>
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
      <main className={`${EDITOR_MAIN} ${archivoItalic.variable}`}>{studyArticle(props, (header) => <HeaderFrame>{header}</HeaderFrame>)}</main>
    ),
  };
  return { ...config, root, components: components as unknown as EditorConfig["components"] };
}
