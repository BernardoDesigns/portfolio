"use client";

import { createUsePuck, type ComponentConfig } from "@puckeditor/core";
import { createContext, use, useRef, useState, type ReactNode } from "react";
import { BlockFrame } from "../../components/editor/BlockFrame";
import type { BlockType } from "../content/schema";
import type { editorConfig } from "./config";
import { dropIndex } from "./reorder";

const usePuck = createUsePuck();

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

/** The layer under the bar, for Esc from the canvas: whether one is open, and how to close it. */
export const OpenLayer = createContext({ open: false, close: () => {} });

// Resize waits for its storage (the next ticket): with no start and span the frame draws no change of width.
const noResize = () => {};

/**
 * One block in the kit's frame, selected through Puck. The outer div keeps the block's clicks from Puck's preview,
 * which deselects on any click that reaches it.
 */
function Framed({ id, name, children }: { id: string; name: string; children: ReactNode }) {
  const selected = usePuck((s) => s.selectedItem?.props.id === id);
  const count = usePuck((s) => s.appState.data.content.length);
  const dispatch = usePuck((s) => s.dispatch);
  const selectorOf = usePuck((s) => s.getSelectorForId);
  const layer = use(OpenLayer);
  const wrap = useRef<HTMLDivElement>(null);
  // How far the handle has carried the block, while held.
  const [lift, setLift] = useState<number | null>(null);

  const moveTo = (to: number) => {
    const from = selectorOf(id);
    if (!from || to === from.index || to < 0 || to >= count) return;
    dispatch({ type: "move", sourceIndex: from.index, sourceZone: from.zone, destinationIndex: to, destinationZone: from.zone });
    // Puck's selection is a place, not a block: it follows the block to where it went.
    dispatch({ type: "setUi", ui: { itemSelector: { index: to, zone: from.zone } }, recordHistory: false });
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
    moveTo(dropIndex(middles, from, lift ?? 0));
  };

  return (
    <div
      ref={wrap}
      onClick={(event) => event.stopPropagation()}
      style={lift === null ? undefined : { position: "relative", zIndex: 1, transform: `translateY(${lift}px)` }}
    >
      <BlockFrame
        selected={selected}
        label={name}
        onSelect={() => dispatch({ type: "setUi", ui: { itemSelector: selectorOf(id) } })}
        // The kit's Esc contract: an open layer closes first and the block stays selected.
        onDeselect={() => {
          if (!layer.open) return dispatch({ type: "setUi", ui: { itemSelector: null }, recordHistory: false });
          layer.close();
          return false;
        }}
        onResize={noResize}
        onMove={(direction) => {
          moveTo((selectorOf(id)?.index ?? 0) + (direction === "up" ? -1 : 1));
          // A focused element the move carries through the DOM loses focus: the handle takes it back, so Up and Down
          // keep working and Esc still reaches the frame.
          requestAnimationFrame(() => wrap.current?.querySelector<HTMLElement>(".editor-handle")?.focus());
        }}
        onDragStart={() => setLift(0)}
        onDrag={setLift}
        onDragEnd={drop}
      >
        {children}
      </BlockFrame>
    </div>
  );
}

type EditorConfig = typeof editorConfig;

/**
 * Every block framed. `inline` hands each block Puck's drag ref, which is never attached: Puck then adds no wrapper,
 * overlay, click listener or drag of its own, and the frame is the one wrapper.
 */
export function withFrames(config: EditorConfig): EditorConfig {
  const framed = (type: BlockType, component: ComponentConfig) => {
    const Render = component.render;
    return {
      ...component,
      inline: true,
      render: (props: Parameters<typeof Render>[0]) => (
        <Framed id={props.id} name={BLOCK_NAMES[type]}>
          <Render {...props} />
        </Framed>
      ),
    };
  };
  // Each block's own props pass through untouched, so the loop can treat them alike.
  const blocks = Object.entries(config.components as Record<BlockType, ComponentConfig>);
  const components = Object.fromEntries(blocks.map(([type, component]) => [type, framed(type as BlockType, component)]));
  return { ...config, components: components as unknown as EditorConfig["components"] };
}
