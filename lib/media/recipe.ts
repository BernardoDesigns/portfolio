import { z } from "zod";

// The shape of an image edit (lib/media/edit applies it). Zod only, so the content schema and the editor can read it
// without pulling sharp into a browser bundle.

const slider = z.number().int().min(-100).max(100);

export const ADJUSTMENTS = [
  "brightness",
  "contrast",
  "black",
  "saturation",
  "warmth",
  "exposure",
] as const;
export type Adjustment = (typeof ADJUSTMENTS)[number];

const unit = z.number().min(0).max(1);

export const cropSchema = z
  .strictObject({ x: unit, y: unit, w: unit.positive(), h: unit.positive() })
  .refine(
    (crop) => crop.x + crop.w <= 1.000001 && crop.y + crop.h <= 1.000001,
    { error: "the crop runs off the image" },
  );

export const recipeSchema = z.strictObject({
  crop: cropSchema.optional(),
  rotate: z
    .union([z.literal(0), z.literal(90), z.literal(180), z.literal(270)])
    .optional(),
  flip: z.boolean().optional(),
  adjust: z.partialRecord(z.enum(ADJUSTMENTS), slider).optional(),
});

export type Recipe = z.infer<typeof recipeSchema>;
export type Crop = z.infer<typeof cropSchema>;

/**
 * Where an edited image came from: `source` is what the server bakes from, an original upload (originals/<slug>/…) or a
 * media file's name (<hash>.webp). `base` is the unedited image's public media name, which the editor shows while editing
 * (an original is private).
 */
export const editSchema = recipeSchema.extend({ source: z.string().min(1), base: z.string().min(1).optional() });
export type ImageEdit = z.infer<typeof editSchema>;

/** True when the recipe changes nothing: no crop, no turn, no flip, every slider at 0. */
export function isEmptyRecipe(recipe: Recipe) {
  const { crop, rotate = 0, flip = false, adjust = {} } = recipe;
  const fullCrop =
    !crop || (crop.x === 0 && crop.y === 0 && crop.w === 1 && crop.h === 1);
  return (
    fullCrop &&
    rotate === 0 &&
    !flip &&
    Object.values(adjust).every((value) => !value)
  );
}

/**
 * The light sliders as per-channel slope and offset (0-255 scale) plus a warmth recomb and a modulate, the operations
 * sharp has built in. The editor's live preview draws the same numbers with an SVG filter (feComponentTransfer is the same
 * slope and offset), so what you see while dragging is what gets baked, give or take modulate's colour space.
 */
export function lightOf(adjust: Recipe["adjust"] = {}) {
  const value = (key: Adjustment) => adjust[key] ?? 0;
  // Exposure: ±1 stop.
  let slope = 2 ** (value("exposure") / 100);
  let offset = 0;
  // Black level: up to 50 levels. Positive crushes the shadows to black; negative lifts black to grey.
  const black = (value("black") / 100) * 50;
  if (black > 0) {
    const gain = 255 / (255 - black);
    slope *= gain;
    offset = -black * gain;
  } else if (black < 0) {
    const gain = (255 + black) / 255;
    slope *= gain;
    offset = -black;
  }
  // Contrast: around mid grey, from flat (×0.5) to double.
  const contrast = 2 ** (value("contrast") / 100);
  offset = (offset - 128) * contrast + 128;
  slope *= contrast;
  // Warmth: red up and blue down (or the reverse), up to 12 percent.
  const warm = (value("warmth") / 100) * 0.12;
  return {
    slope,
    offset,
    warmth: [1 + warm, 1, 1 - warm] as const,
    brightness: 1 + value("brightness") / 200,
    saturation: 1 + value("saturation") / 100,
  };
}
