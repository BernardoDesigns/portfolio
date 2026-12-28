import "./in-memory";
import sharp from "sharp";

import { MAX_PIXELS } from "./image";
import { lightOf, type Recipe } from "./recipe";

export * from "./recipe";

/**
 * An image edit is a recipe, not new pixels. The block keeps it beside the image with the file it was made from (`source`),
 * so the next edit starts from that file again and any step can be undone, months later. The pipeline bakes the recipe
 * into a new base image and its copies (lib/media/variants), so public pages carry no editing code at all.
 *
 * Order, as a darkroom would: turn, flip, crop, then light (exposure, black level, contrast, warmth, then brightness and
 * saturation). Crop is in fractions of the turned image, so it holds whatever size the source is.
 */

/** The recipe applied to `input`, as a lossless PNG for processImage to re-encode and name. */
export async function applyRecipe(
  input: Buffer,
  recipe: Recipe,
): Promise<Buffer> {
  const { crop, rotate = 0, flip = false, adjust } = recipe;
  // Upright first (EXIF), then the recipe's turn, so its fractions match what the editor showed.
  const upright = await sharp(input, { limitInputPixels: MAX_PIXELS })
    .rotate()
    .toBuffer();
  let image = sharp(upright).rotate(rotate);
  if (flip) image = image.flop();
  if (crop) {
    const { info } = await image.clone().toBuffer({ resolveWithObject: true });
    const left = Math.round(crop.x * info.width);
    const top = Math.round(crop.y * info.height);
    const width = Math.max(
      1,
      Math.min(info.width - left, Math.round(crop.w * info.width)),
    );
    const height = Math.max(
      1,
      Math.min(info.height - top, Math.round(crop.h * info.height)),
    );
    image = sharp(await image.toBuffer()).extract({ left, top, width, height });
  }
  const light = lightOf(adjust);
  if (light.slope !== 1 || light.offset !== 0)
    image = sharp(await image.toBuffer()).linear(light.slope, light.offset);
  if (light.warmth[0] !== 1) {
    const [r, g, b] = light.warmth;
    image = sharp(await image.toBuffer()).recomb([
      [r, 0, 0],
      [0, g, 0],
      [0, 0, b],
    ]);
  }
  if (light.brightness !== 1 || light.saturation !== 1) {
    image = sharp(await image.toBuffer()).modulate({
      brightness: light.brightness,
      saturation: light.saturation,
    });
  }
  return image.png().toBuffer();
}
