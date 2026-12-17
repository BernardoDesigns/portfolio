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
};

// The rule's own weight, --rule-slab in app/globals.css.
const RULE = 6;

// A divider is its rule with the same room above and below, 32 to 240px each in steps of 8: its height moves by two at a time.
// Under 32 its box would be shorter than the page's own gap between blocks, which the grid can't draw.
export const spaceOf = (height: number) => (height - RULE) / 2;
export const DIVIDER_HEIGHT: Height = { min: 32 * 2 + RULE, max: 240 * 2 + RULE, step: 16, say: (px) => `${Math.round(spaceOf(px))} pixels above and below` };

export const SPACER_HEIGHT: Height = { min: 8, max: 240, step: 8, say: (px) => `${Math.round(px)} pixels tall` };

// An embed stores its shape, width over height, so it keeps that shape at every screen width.
export const aspectOf = (height: number, width: number) => Math.round((width / height) * 10000) / 10000;
export const EMBED_HEIGHT: Height = { min: 160, max: 1200, step: 8, say: (px) => `${Math.round(px)} pixels tall` };

// The nearest height the block can be set to.
export const snapHeight = ({ min, max, step }: Height, px: number) => Math.min(max, Math.max(min, min + Math.round((px - min) / step) * step));
