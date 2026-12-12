/** Where a block sits on the 12-column grid: the column it starts on (1 to 12) and how many it spans. */
export type Placement = { start: number; span: number };

export type ImageSize = "inline" | "wide" | "full";

/** The block types that take a placement. Every other block keeps the default one. */
export const RESIZABLE = ["RichText", "Image", "Video"] as const;

/**
 * An Image size is a preset that writes a placement: the columns its class gives it on a wide screen. Inline keeps the
 * reading columns 2 to 9, wide 1 to 10, full 1 to 12 (the "Poured wall" layout in app/globals.css).
 */
export const PRESETS: Record<ImageSize, Placement> = {
  inline: { start: 2, span: 8 },
  wide: { start: 1, span: 10 },
  full: { start: 1, span: 12 },
};

/**
 * The preset the bar shows pressed: with a placement, the preset it matches, or none ("") for any other; with none,
 * the size it was given.
 */
export function presetOf(size: ImageSize, placement: Placement | undefined): ImageSize | "" {
  if (!placement) return size;
  const match = (Object.keys(PRESETS) as ImageSize[]).find((name) => PRESETS[name].start === placement.start && PRESETS[name].span === placement.span);
  return match ?? "";
}
