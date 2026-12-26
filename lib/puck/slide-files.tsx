"use client";

import { createUsePuck, useGetPuck } from "@puckeditor/core";
import { useEffect, useRef, useState, type DragEvent, type MouseEvent, type ReactNode } from "react";
import { ErrorGlyph } from "../../components/icons";
import type { BlockProps, BlockType } from "../content/schema";
import { MAX_SLIDES } from "../content/slides";
import { sendBatch } from "./batch";

const usePuck = createUsePuck();
type Puck = ReturnType<ReturnType<typeof useGetPuck>>;
type Slides = BlockProps<"SlideShow">["slides"];

export const IMAGE_TYPES = "image/jpeg,image/png,image/webp,image/avif";

/** The slide show's slides as they are now, read fresh: an upload lands seconds after it was asked for. */
const slidesOf = (puck: Puck, id: string): Slides | undefined => {
  const at = puck.getSelectorForId(id);
  const block = at && puck.getItemBySelector(at);
  return block?.type === "SlideShow" ? (((block.props as { slides?: Slides }).slides ?? []) as Slides) : undefined;
};

/** Writes a slide show's slides: one step in history, like any edit. A block that has gone takes nothing. */
export function setSlides(puck: Puck, id: string, change: (slides: Slides) => Slides) {
  const at = puck.getSelectorForId(id);
  const block = at && puck.getItemBySelector(at);
  if (!at || !block || block.type !== "SlideShow") return;
  const slides = change(((block.props as { slides?: Slides }).slides ?? []) as Slides);
  puck.dispatch({ type: "replace", destinationIndex: at.index, destinationZone: at.zone, data: { ...block, props: { ...block.props, slides } } });
}

/**
 * Files for a slide show, from a drop on the block, a click on it or its settings: each image is added at the end as
 * it arrives, with an empty caption: Puck draws the field typed in place only for a caption that is there. Answers with
 * one line per file that didn't make it.
 */
export function addSlideFiles(getPuck: () => Puck, id: string, slug: string, files: readonly File[]): Promise<string[]> {
  const room = MAX_SLIDES - (slidesOf(getPuck(), id)?.length ?? MAX_SLIDES);
  return sendBatch(id, slug, files, room, (image) => setSlides(getPuck(), id, (slides) => (slides.length < MAX_SLIDES ? [...slides, { image, caption: "" }] : slides)));
}

/** What went wrong with a batch, in words beside the error icon, with a way to put it away. */
export function BatchProblems({ lines, onClose }: { lines: readonly string[]; onClose: () => void }) {
  if (!lines.length) return null;
  return (
    <div className="editor-batch-problems" role="alert">
      <ErrorGlyph />
      <ul>
        {lines.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
      <button type="button" className="editor-btn" onClick={onClose}>
        OK
      </button>
    </div>
  );
}

/**
 * A block's frame takes files when its block is a slide show (Bernardo, Dec 26, 2026: "batch upload a few images"):
 * dropped on it, or chosen after a click on it while it is selected and still empty. `handlers` go on the frame's
 * wrapper, `over` says files are held over it, and `extra` is the unseen file input and any problems, drawn under it.
 */
export function useBlockFiles(id: string, type: BlockType, slug: string, selected: boolean): { handlers: object; over: boolean; onClick: (event: MouseEvent<HTMLElement>) => void; extra: ReactNode } {
  const takes = type === "SlideShow";
  const getPuck = useGetPuck();
  const empty = usePuck((s) => takes && ((s.appState.data.content.find((block) => block.props.id === id)?.props as { slides?: unknown[] } | undefined)?.slides ?? []).length === 0);
  const [over, setOver] = useState(false);
  const [problems, setProblems] = useState<string[]>([]);
  const input = useRef<HTMLInputElement>(null);
  const live = useRef(true);
  useEffect(() => () => void (live.current = false), []);
  if (!takes) return { handlers: {}, over: false, onClick: () => {}, extra: null };

  const add = async (files: File[]) => {
    if (!files.length) return;
    setProblems([]);
    const lines = await addSlideFiles(getPuck, id, slug, files);
    if (live.current) setProblems(lines);
  };
  const carriesFiles = (event: DragEvent) => [...event.dataTransfer.types].includes("Files");
  const handlers = {
    onDragOver: (event: DragEvent<HTMLElement>) => {
      if (!carriesFiles(event)) return;
      event.preventDefault();
      event.dataTransfer.dropEffect = "copy";
      setOver(true);
    },
    onDragLeave: (event: DragEvent<HTMLElement>) => {
      if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setOver(false);
    },
    onDrop: (event: DragEvent<HTMLElement>) => {
      if (!carriesFiles(event)) return;
      event.preventDefault();
      setOver(false);
      void add([...event.dataTransfer.files]);
    },
  };
  return {
    handlers,
    over,
    // The first click selects the block, as on any block. A click on it after that, while it holds nothing, asks for files.
    onClick: (event) => {
      if (selected && empty && (event.target as Element).closest(".editor-pick, .empty-slot")) input.current?.click();
    },
    extra: (
      <>
        <input
          ref={input}
          type="file"
          multiple
          hidden
          accept={IMAGE_TYPES}
          aria-label="Choose images for this slide show"
          onChange={(event) => {
            const files = [...(event.currentTarget.files ?? [])];
            event.currentTarget.value = "";
            void add(files);
          }}
        />
        <BatchProblems lines={problems} onClose={() => setProblems([])} />
      </>
    ),
  };
}

/** A file let go anywhere else on the canvas would make the browser leave the editor for that file. It does nothing instead. */
export function FileDropGuard() {
  const mark = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const view = mark.current?.ownerDocument.defaultView;
    if (!view) return;
    const hold = (event: globalThis.DragEvent) => {
      if (event.dataTransfer && [...event.dataTransfer.types].includes("Files")) event.preventDefault();
    };
    view.addEventListener("dragover", hold);
    view.addEventListener("drop", hold);
    return () => {
      view.removeEventListener("dragover", hold);
      view.removeEventListener("drop", hold);
    };
  }, []);
  return <span ref={mark} hidden />;
}
