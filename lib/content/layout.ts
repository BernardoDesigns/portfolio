/** Where a block sits on the 12-column grid: the column it starts on (1 to 12) and how many it spans. */
export type Placement = { start: number; span: number };

export type ImageSize = "inline" | "wide" | "full";

/** The block types that take a placement: every content block. A Divider and a Spacer are rules and air, and keep theirs. */
export const RESIZABLE = ["SectionHeading", "RichText", "Image", "Gallery", "Video", "BeforeAfter", "Quote", "Metrics"] as const;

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
