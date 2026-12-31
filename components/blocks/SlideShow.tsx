import { isValidElement, type ReactNode } from "react";
import { captionNode, captionWords, type CaptionValue } from "./Caption";
import { isEdge, type Placement } from "../../lib/content/layout";
import type { BlockProps } from "../../lib/content/schema";
import { slideBoxShape, slidePhoneShape } from "../../lib/content/slides";
import { SlideShowBox } from "../SlideShowBox";
import { EmptySlot } from "./EmptySlot";
import { BlockImg } from "./Image";
import { ZoomOpen } from "./ZoomOpen";

type Slide = Omit<BlockProps<"SlideShow">["slides"][number], "caption"> & { caption?: CaptionValue };
/** A slide's caption for the box, a client component: rich text is drawn here, and one with no words is none. */
const drawn = (caption: CaptionValue): ReactNode => (typeof caption === "string" || isValidElement(caption) || caption == null || caption === false ? (caption as ReactNode) : captionWords(caption) ? captionNode(caption) : "");

/**
 * Images one at a time, each whole inside one box, with its caption under the controls (Bernardo, Dec 26, 2026). A
 * server component: only the box, which turns the slides, is a client one, and it lives in components/ as the before
 * and after box does. `shape` (width over height) sets the box; left out, the first image does. `editing`: the canvas,
 * where a caption is a field typed in place and an empty show says how to fill it. An animation waits on its first frame
 * until its slide is the one on show (Bernardo, Dec 28, 2026); the box lets it go.
 */
export function SlideShow({ slides, placement, shape, editing }: { slides: Slide[]; placement?: Placement; shape?: number; editing?: boolean }) {
  const shown = slides.filter((slide) => slide.image.src);
  const box = shape ?? slideBoxShape(shown);
  return (
    <figure className="slide-show" data-start={placement?.start} data-span={placement?.span} data-edge={isEdge(placement) ? "" : undefined}>
      {shown.length === 0 ? (
        <EmptySlot kind="Slide show" hint={editing ? "Drop images here, or click to choose files" : undefined} shape={box} resizes />
      ) : (
        <SlideShowBox shape={box} phoneShape={slidePhoneShape(shown, box)} captions={shown.map((slide) => drawn(slide.caption))} editing={editing}>
          {shown.map((slide, index) => (
            // By place: the same file can be in a show twice.
            <BlockImg key={index} image={slide.image} span={placement?.span} edge={isEdge(placement)} boxed waits />
          ))}
        </SlideShowBox>
      )}
      {shown.length > 0 && !editing ? <ZoomOpen label="See this slide show larger" /> : null}
    </figure>
  );
}
