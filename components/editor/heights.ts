// The blocks whose height a person sets with the corner points. The frame speaks in one unit, the height in px of what it
// resizes (the block, or the part of it marked data-resize-height), and these turn that into what each block stores.
// docs/specs/resize-height.md.

export type Height = {
  min: number;
  max: number;
  // A drag and an arrow key land on `min` plus a whole number of these.
  step: number;
  // The height in the words a screen reader hears.
  say: (px: number) => string;
  // A least height, under which the block keeps its own: asked for that or less, the frame reports 0, which clears it.
  least?: boolean;
};

const tall = (px: number) => `${Math.round(px)} pixels tall`;

// The rule's own weight, --rule-slab in app/globals.css.
const RULE = 6;

// A divider is its rule with the same room above and below, 32 to 240px each in steps of 8: its height moves by two at a time.
// Under 32 its box would be shorter than the page's own gap between blocks, which the grid can't draw.
export const spaceOf = (height: number) => (height - RULE) / 2;
export const DIVIDER_HEIGHT: Height = { min: 32 * 2 + RULE, max: 240 * 2 + RULE, step: 16, say: (px) => `${Math.round(spaceOf(px))} pixels above and below` };

export const SPACER_HEIGHT: Height = { min: 8, max: 240, step: 8, say: tall };

// An embed stores its shape, width over height, so it keeps that shape at every screen width.
export const aspectOf = (height: number, width: number) => Math.round((width / height) * 10000) / 10000;
export const EMBED_HEIGHT: Height = { min: 160, max: 1200, step: 8, say: tall };

// A picture (an image, a video's poster, a before and after) stores a shape too, and fills it cropped from the middle, never
// stretched. With none it is whole. The range is wide so a long screenshot or a small logo doesn't jump as a point is taken up.
export const MEDIA_HEIGHT: Height = { min: 24, max: 4000, step: 8, say: tall };

// The shape to store for a height, or nothing at the step nearest the picture's own height (`own` is its width over its
// height): that is how a person gets the whole picture back.
export const shapeOf = (height: number, width: number, own: number) => {
  const off = height - width / own;
  return off > -MEDIA_HEIGHT.step / 2 && off <= MEDIA_HEIGHT.step / 2 ? undefined : Math.min(10, Math.max(0.1, aspectOf(height, width)));
};

// Text and a heading store a least height in px: room under the words, which are never cut off.
export const TEXT_HEIGHT: Height = { min: 16, max: 4000, step: 8, say: tall, least: true };

// The nearest height the block can be set to.
export const snapHeight = ({ min, max, step }: Height, px: number) => Math.min(max, Math.max(min, min + Math.round((px - min) / step) * step));
