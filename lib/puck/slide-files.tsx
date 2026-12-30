"use client";

import { createUsePuck, useGetPuck } from "@puckeditor/core";
import { useEffect, useRef, useState, type DragEvent, type MouseEvent, type ReactNode } from "react";
import { ErrorGlyph } from "../../components/icons";
import type { BlockProps, BlockType } from "../content/schema";
import { MAX_SLIDES } from "../content/slides";
import { byName, sendBatch } from "./batch";
import { sameProportions } from "./proportions";

const usePuck = createUsePuck();
type Puck = ReturnType<ReturnType<typeof useGetPuck>>;
type Slides = BlockProps<"SlideShow">["slides"];
type Pair = Pick<BlockProps<"BeforeAfter">, "before" | "after">;
const SIDES = ["before", "after"] as const;

export const IMAGE_TYPES = "image/jpeg,image/png,image/webp,image/avif,image/gif";

/** A before and after's two images as they are now, read fresh. */
const pairOf = (puck: Puck, id: string): Pair | undefined => {
  const at = puck.getSelectorForId(id);
  const block = at && puck.getItemBySelector(at);
  return block?.type === "BeforeAfter" ? (block.props as unknown as Pair) : undefined;
};

/** The sides of a before and after that hold no image yet, before first. */
const openSides = (pair: Pair | undefined) => (pair ? SIDES.filter((side) => !pair[side]?.src) : []);

/**
 * Files for a before and after, dropped on the block or chosen after a click on it (Bernardo, Dec 26, 2026: batch
 * upload "where you have to upload more than one image (like the before and after)"). Two at once: the first by file
 * name is Before, the second After. One fills the next open side. An image that is already there is never replaced
 * this way: that is Settings' job. Answers with one line per file that didn't make it.
 */
export async function addPairFiles(getPuck: () => Puck, id: string, slug: string, files: readonly File[]): Promise<string[]> {
  const room = openSides(pairOf(getPuck(), id)).length;
  if (!room) return ["Both sides have an image already. Replace one in Settings."];
  return sendBatch(id, slug, [...files].sort(byName), room, (image) => {
    const puck = getPuck();
    const at = puck.getSelectorForId(id);
    const block = at && puck.getItemBySelector(at);
    const side = openSides(pairOf(puck, id))[0];
    if (!at || !block || !side) return;
    puck.dispatch({ type: "replace", destinationIndex: at.index, destinationZone: at.zone, data: { ...block, props: { ...block.props, [side]: image } } });
  });
}

/**
 * A file for an image block that holds none yet, dropped on it or chosen after a click on it (Bernardo, Dec 30, 2026:
 * "click inside the square to select a file and drag and drop like the other content blocks"). One file: a second is
 * said to be one too many. As from Settings, the alt text typed meanwhile is kept, and a box shape cut for a picture
 * of other proportions is dropped so the new one arrives whole. An image that is already there is never replaced this
 * way: that is Settings' job, as on a before and after.
 */
export async function addImageFile(getPuck: () => Puck, id: string, slug: string, files: readonly File[]): Promise<string[]> {
  const imageOf = () => {
    const puck = getPuck();
    const at = puck.getSelectorForId(id);
    const block = at && puck.getItemBySelector(at);
    return at && block?.type === "Image" ? { puck, at, block, image: (block.props as unknown as BlockProps<"Image">).image } : undefined;
  };
  if (imageOf()?.image.src) return ["This block has an image already. Replace it in Settings."];
  return sendBatch(id, slug, files, 1, (image) => {
    const now = imageOf();
    if (!now || now.image.src) return;
    const props: Record<string, unknown> = { ...now.block.props, image: { ...image, alt: now.image.alt || image.alt } };
    if (!sameProportions(now.image, image)) delete props.shape;
    now.puck.dispatch({ type: "replace", destinationIndex: now.at.index, destinationZone: now.at.zone, data: { ...now.block, props } as typeof now.block });
  });
}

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
  const takes = type === "SlideShow" || type === "BeforeAfter" || type === "Image";
  const getPuck = useGetPuck();
  // Whether the block still shows its empty slot: no slide yet, a side of the pair still open, or no image.
  const empty = usePuck((s) => {
    if (!takes) return false;
    const props = s.appState.data.content.find((block) => block.props.id === id)?.props as ({ slides?: unknown[]; image?: { src?: string } } & Partial<Pair>) | undefined;
    if (type === "Image") return !props?.image?.src;
    return type === "SlideShow" ? (props?.slides ?? []).length === 0 : !(props?.before?.src && props?.after?.src);
  });
  const [over, setOver] = useState(false);
  const [problems, setProblems] = useState<string[]>([]);
  const input = useRef<HTMLInputElement>(null);
  const live = useRef(true);
  const sending = useRef(false);
  useEffect(() => () => void (live.current = false), []);
  if (!takes) return { handlers: {}, over: false, onClick: () => {}, extra: null };

  const add = async (files: File[]) => {
    if (!files.length) return;
    // An image block holds one: a second file while the first is on its way would be sent and then thrown away.
    if (type === "Image" && sending.current) return setProblems(["An image is on its way to this block already."]);
    setProblems([]);
    sending.current = true;
    const lines = await (type === "SlideShow" ? addSlideFiles : type === "Image" ? addImageFile : addPairFiles)(getPuck, id, slug, files).finally(() => void (sending.current = false));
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
          multiple={type !== "Image"}
          hidden
          accept={IMAGE_TYPES}
          aria-label={type === "SlideShow" ? "Choose images for this slide show" : type === "Image" ? "Choose an image for this block" : "Choose the before and after images"}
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
