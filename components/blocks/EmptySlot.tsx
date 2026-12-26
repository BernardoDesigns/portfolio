import { shapeProps } from "./Picture";

/** The media blocks, named as the block picker names them, and the case study's cover. */
export type SlotKind = "Image" | "Video" | "Before / after" | "Slide show" | "Embed" | "Cover";

/** The shape a slot takes when its block has none of its own yet. */
export const DEFAULT_SHAPE = 16 / 9;

/** A picture's own shape, when it has a real size: a study's first cover is 1 by 1, which is no shape. */
export const shapeOf = ({ width, height }: { width: number; height: number }) => (width > 1 && height > 1 ? width / height : undefined);

/**
 * A media block with nothing in it yet: one quiet box that names the block, in the shape the block will keep, so the
 * layout holds its place. Only a draft ever holds one, since Publish refuses an unfilled block. It is no control: a
 * click falls through to the block around it, as a click on the picture does. `resizes` marks it as the part a corner
 * point sets the height of (components/editor/BlockFrame.tsx).
 */
export function EmptySlot({ kind, hint, shape, resizes }: { kind: SlotKind; hint?: string; shape?: number; resizes?: boolean }) {
  return (
    <div className="empty-slot" {...(resizes ? { "data-resize-height": "" } : {})} {...shapeProps(shape || DEFAULT_SHAPE)}>
      {/* A span, not a paragraph: in the case study header a paragraph is reading text. */}
      <span>
        {kind}
        {hint ? <span>{hint}</span> : null}
      </span>
    </div>
  );
}
