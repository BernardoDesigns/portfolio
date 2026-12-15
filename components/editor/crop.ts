// The image editor's geometry, with no DOM in it. The crop is kept as fractions of the turned and flipped photo (what the
// recipe stores). On screen it is a box in pixels from the stage's top left, over a photo that can be zoomed and moved.
import type { Crop, Recipe } from "@/lib/media/recipe";

export type Size = { w: number; h: number };
export type Box = Size & { x: number; y: number };
// x and y are how far the photo's middle is from the stage's, as fractions of the fitted photo, so a resize keeps them true.
export type View = { zoom: number; x: number; y: number };

export const FULL: Crop = { x: 0, y: 0, w: 1, h: 1 };
export const REST: View = { zoom: 1, x: 0, y: 0 };
export const MAX_ZOOM = 6;
// The smallest side a handle can drag the box to.
const MIN_PX = 32;
// Closer to the photo's edge than this is the edge.
const NEAR = 0.0005;

const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));

/** The photo's size when the whole of it just fits the stage. */
export function fit(photo: Size, stage: Size): Size {
  const scale = Math.min(stage.w / photo.w, stage.h / photo.h);
  return { w: photo.w * scale, h: photo.h * scale };
}

/** Where the photo lies on the stage. */
export function photoBox(stage: Size, fitted: Size, view: View): Box {
  const [w, h] = [fitted.w * view.zoom, fitted.h * view.zoom];
  return { x: stage.w / 2 + view.x * fitted.w - w / 2, y: stage.h / 2 + view.y * fitted.h - h / 2, w, h };
}

export const boxOf = (photo: Box, area: Crop): Box => ({ x: photo.x + area.x * photo.w, y: photo.y + area.y * photo.h, w: area.w * photo.w, h: area.h * photo.h });

export function areaOf(photo: Box, box: Box): Crop {
  const [w, h] = [Math.min(1, box.w / photo.w), Math.min(1, box.h / photo.h)];
  return { x: clamp((box.x - photo.x) / photo.w, 0, 1 - w), y: clamp((box.y - photo.y) / photo.h, 0, 1 - h), w, h };
}

/** The view nearest the one asked for whose photo still covers the box, which holds its place on screen. */
export function settle(stage: Size, fitted: Size, box: Box, asked: View): View {
  const zoom = clamp(asked.zoom, Math.max(1, box.w / fitted.w, box.h / fitted.h), MAX_ZOOM);
  const along = (want: number, at: number, length: number, room: number, side: number) => {
    const half = (side * zoom) / 2;
    return clamp(want * side, at + length - half - room / 2, at + half - room / 2) / side;
  };
  return { zoom, x: along(asked.x, box.x, box.w, stage.w, fitted.w), y: along(asked.y, box.y, box.h, stage.h, fitted.h) };
}

/** The part of the photo that is on the stage: how far the box can go. */
export function boundsOf(stage: Size, photo: Box): Box {
  const [x, y] = [Math.max(0, photo.x), Math.max(0, photo.y)];
  return { x, y, w: Math.min(stage.w, photo.x + photo.w) - x, h: Math.min(stage.h, photo.y + photo.h) - y };
}

export const fitsIn = (bounds: Box, box: Box) =>
  box.x >= bounds.x - 1 && box.y >= bounds.y - 1 && box.x + box.w <= bounds.x + bounds.w + 1 && box.y + box.h <= bounds.y + bounds.h + 1;

/** Drags a corner or an edge ("nw", "e"), with the side across from it held still. A ratio holds the box's shape. */
export function resize(box: Box, handle: string, dx: number, dy: number, bounds: Box, ratio: number | null): Box {
  const [left, right, top, bottom] = ["w", "e", "n", "s"].map((side) => handle.includes(side));
  const room = (low: boolean, high: boolean, at: number, length: number, from: number, span: number) =>
    low ? at + length - from : high ? from + span - at : 2 * Math.min(at + length / 2 - from, from + span - at - length / 2);
  const place = (low: boolean, high: boolean, at: number, length: number, next: number) => (low ? at + length - next : high ? at : at + (length - next) / 2);
  const roomX = room(left, right, box.x, box.w, bounds.x, bounds.w);
  const roomY = room(top, bottom, box.y, box.h, bounds.y, bounds.h);
  let w = box.w + (left ? -dx : right ? dx : 0);
  let h = box.h + (top ? -dy : bottom ? dy : 0);
  if (ratio) {
    const across = left || right;
    w = across && (top || bottom) ? Math.max(w, h * ratio) : across ? w : h * ratio;
    w = Math.min(Math.max(w, MIN_PX, MIN_PX * ratio), roomX, roomY * ratio);
    h = w / ratio;
  } else {
    if (left || right) w = Math.min(Math.max(w, MIN_PX), roomX);
    if (top || bottom) h = Math.min(Math.max(h, MIN_PX), roomY);
  }
  return { x: place(left, right, box.x, box.w, w), y: place(top, bottom, box.y, box.h, h), w, h };
}

export const move = (box: Box, dx: number, dy: number, bounds: Box): Box => ({
  ...box,
  x: clamp(box.x + dx, bounds.x, bounds.x + bounds.w - box.w),
  y: clamp(box.y + dy, bounds.y, bounds.y + bounds.h - box.h),
});

/** The crop in a new shape, about the same middle and with as many pixels as it had, or as many as the photo has room for. */
export function snap(area: Crop, photo: Size, ratio: number): Crop {
  let w = Math.sqrt(area.w * photo.w * area.h * photo.h * ratio);
  w = Math.min(w, photo.w, photo.h * ratio);
  const [fw, fh] = [w / photo.w, w / ratio / photo.h];
  return { x: clamp(area.x + (area.w - fw) / 2, 0, 1 - fw), y: clamp(area.y + (area.h - fh) / 2, 0, 1 - fh), w: fw, h: fh };
}

/** The crop after the photo under it turns a quarter clockwise, or is mirrored left to right. */
export const turned = ({ x, y, w, h }: Crop): Crop => ({ x: Math.max(0, 1 - y - h), y: x, w: h, h: w });
export const mirrored = ({ x, y, w, h }: Crop): Crop => ({ x: Math.max(0, 1 - x - w), y, w, h });

/** The recipe with everything that changes nothing left out. */
export function recipeOf({ crop, rotate, flip, adjust }: Required<Recipe>): Recipe {
  const full = crop.x < NEAR && crop.y < NEAR && crop.w > 1 - NEAR && crop.h > 1 - NEAR;
  const set = Object.entries(adjust).filter(([, value]) => value);
  return {
    ...(full ? {} : { crop }),
    ...(rotate ? { rotate } : {}),
    ...(flip ? { flip } : {}),
    ...(set.length ? { adjust: Object.fromEntries(set) } : {}),
  };
}
