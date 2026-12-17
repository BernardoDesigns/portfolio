/** Where a block sits on the 12-column grid: the column it starts on (1 to 12) and how many it spans. */
export type Placement = { start: number; span: number };

export type ImageSize = "inline" | "wide" | "full";

/** The block types that take a placement: every block, since v4 a Divider and a Spacer too. */
export const RESIZABLE = ["SectionHeading", "RichText", "Image", "Video", "BeforeAfter", "Embed", "Divider", "Spacer"] as const;
/** The blocks whose corner points also set a height: a Divider's room, a Spacer's height, an Embed's shape. */
export const TALL = ["Embed", "Divider", "Spacer"] as const;
/** The corner points' steps and bounds for room and height, in pixels (the schema's `room`). */
export const ROOM = { step: 8, min: 8, max: 240 } as const;
/** Pixels snapped to the room's steps and kept inside its bounds. */
export const snapRoom = (px: number) => Math.min(ROOM.max, Math.max(ROOM.min, Math.round(px / ROOM.step) * ROOM.step));

/**
 * The columns an Image's stored size gives it on a wide screen while it has no placement of its own (sizes are no
 * longer chosen in the editor: the corner points write a placement). Inline keeps the
 * reading columns 2 to 9, wide 1 to 10, full 1 to 12 (the "Poured wall" layout in app/globals.css).
 */
export const PRESETS: Record<ImageSize, Placement> = {
  inline: { start: 2, span: 8 },
  wide: { start: 1, span: 10 },
  full: { start: 1, span: 12 },
};

/**
 * The columns a block starts on (Bernardo, Dec 15 2026: the layout he had been setting by hand in Casetext). A block
 * added from the picker gets them, and a stored block with no placement is given them on read (migrations.ts, v3), so
 * every block keeps real columns: it is carried at its own width and another can be dropped beside it. A full image has
 * none: it stays the whole row.
 */
export function startingPlacement(type: string, size?: unknown): Placement | undefined {
  if (type === "SectionHeading" || type === "Video" || type === "BeforeAfter" || type === "Embed") return { start: 2, span: 10 };
  if (type === "RichText") return { start: 3, span: 7 };
  if (type === "Image") return size === "full" ? undefined : size === "wide" ? { start: 2, span: 10 } : { start: 3, span: 8 };
  return undefined;
}
