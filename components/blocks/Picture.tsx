import type { CSSProperties } from "react";
import { srcSets } from "../../lib/media/names";

/** The frame's columns, its widest box and the width from which a block keeps its own columns (app/globals.css). */
const COLUMNS = 12;
const CONTENT_MAX = 1280;
const PLACED_FROM = 768;

/**
 * The `sizes` for a block that spans `span` of the 12 columns: from 768px the smaller of its share of the window and its
 * share of the 1280px frame, under 768 the whole window, where every block stacks. 12 columns is the window up to 1280.
 * `zoom` is how much wider than its box the picture is drawn, when its box crops it.
 */
export function sizesFor(span: number, zoom = 1) {
  const share = (Math.min(COLUMNS, Math.max(1, Math.round(span))) / COLUMNS) * zoom;
  const vw = Math.round(share * 10000) / 100;
  return `(min-width: ${PLACED_FROM}px) min(${vw}vw, ${Math.round(share * CONTENT_MAX)}px), ${Math.round(zoom * 100)}vw`;
}

/** The zoom for a picture cropped to `shape` (width over height): over 1 when the box is taller than the picture. */
export const zoomOf = (width: number, height: number, shape?: number) => (shape ? Math.max(1, width / height / shape) : 1);

/** The one property a shaped box carries. The stylesheet reads it where data-shape is. */
export const shapeProps = (shape?: number) => (shape ? { "data-shape": "", style: { "--shape": shape } as CSSProperties } : {});

type Props = {
  src: string;
  alt: string;
  width: number;
  height: number;
  sizes: string;
  /** Blocks sit below the header and wait; the cover is the first thing seen and doesn't. */
  eager?: boolean;
  /** The box's shape, width over height: the picture fills it, cropped from the middle. Left out, it is whole. */
  shape?: number;
  /** The part of its block a corner point sets the height of (components/editor/BlockFrame.tsx). */
  resizes?: boolean;
};

/**
 * One image, in the smallest file that fills its box. An upload (/media/...) comes as a picture: AVIF for browsers
 * that read it, WebP for the rest, each at every width it has, and the browser picks one from `sizes`. Anything
 * else (a web address, a sample) stays the plain img. The picture adds no box (display: contents), so every rule
 * aimed at the img still lays it out.
 *
 * An animation (a GIF, kept as an animated WebP) plays as it loads and loops as its file says. It has no AVIF. A visitor
 * whose device asks for less motion gets its first frame instead, as a still: the same box, nothing moving.
 */
export function Picture({ src, alt, width, height, sizes, eager = false, shape, resizes }: Props) {
  const sets = srcSets(src, width);
  const load = {
    ...(eager ? ({ fetchPriority: "high" } as const) : ({ loading: "lazy", decoding: "async" } as const)),
    ...(resizes ? { "data-resize-height": "" } : {}),
    ...shapeProps(shape),
  };
  // eslint-disable-next-line @next/next/no-img-element -- next/image adds a style attribute, and this page is bare HTML
  if (!sets) return <img src={src} alt={alt} width={width} height={height} {...load} />;
  if (sets.still) {
    return (
      <picture>
        <source media="(prefers-reduced-motion: reduce)" srcSet={sets.still} />
        <img src={src} srcSet={sets.webp} sizes={sizes} alt={alt} width={width} height={height} {...load} />
      </picture>
    );
  }
  return (
    <picture>
      <source type="image/avif" srcSet={sets.avif} sizes={sizes} />
      <img src={src} srcSet={sets.webp} sizes={sizes} alt={alt} width={width} height={height} {...load} />
    </picture>
  );
}
