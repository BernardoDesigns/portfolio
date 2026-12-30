/** Where a block sits on the 12-column grid: the column it starts on (1 to 12) and how many it spans. `edge` takes all 12 on to the window's edges. */
export type Placement = { start: number; span: number; edge?: true };

/**
 * The blocks that can be edge to edge: as wide as the window, past the frame's gutters (docs/specs/edge-to-edge-blocks.md;
 * Bernardo, Dec 30, 2026: "allow for a block to be as wide as the page itself"). The ones that carry pictures.
 */
export const EDGE_TO_EDGE = ["Image", "SlideShow", "Video", "BeforeAfter", "Embed"] as const;

/** Whether a placement is edge to edge: all 12 columns and marked so. */
export const isEdge = (placement?: Placement) => placement?.edge === true && placement.start === 1 && placement.span === 12;

export type ImageSize = "inline" | "wide" | "full";

/** The block types that take a placement: every block, since v4 a Divider and a Spacer too. */
export const RESIZABLE = ["SectionHeading", "RichText", "Image", "Video", "BeforeAfter", "SlideShow", "Embed", "Divider", "Spacer"] as const;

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
 * added from the picker gets them, so every block keeps real columns: it is carried at its own width and another can be
 * dropped beside it. A full image has none: it stays the whole row.
 */
export function startingPlacement(type: string, size?: unknown): Placement | undefined {
  if (type === "SectionHeading" || type === "Video" || type === "BeforeAfter" || type === "SlideShow" || type === "Embed") return { start: 2, span: 10 };
  // As wide as the text of his case studies, columns 3 to 10 (Bernardo, Dec 29, 2026: "look to how I made them in the
  // first case study in the index row and then match that width and column placement"). It was 7 columns.
  if (type === "RichText") return { start: 3, span: 8 };
  if (type === "Image") return size === "full" ? undefined : size === "wide" ? { start: 2, span: 10 } : { start: 3, span: 8 };
  return undefined;
}

/**
 * The columns a stored block with no placement is given on read (migrations.ts, v3). They are the starting columns as
 * they stood when v3 was written, and never move: text read from an old file keeps the 7 columns it was laid out on,
 * whatever a new text block starts on today.
 */
export function placementOnRead(type: string, size?: unknown): Placement | undefined {
  return type === "RichText" ? { start: 3, span: 7 } : startingPlacement(type, size);
}
