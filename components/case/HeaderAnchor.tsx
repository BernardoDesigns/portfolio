import type { CSSProperties } from "react";
import { AnchorBand } from "./AnchorBand";

/**
 * The header anchor (Bernardo, Dec 25, 2026): lines laid across the window where a case study's picture used to be. A
 * slab runs over a stack of straight lines, five high, whose weight swells and thins down the stack
 * in a wave. They lie flat since Dec 26, 2026 (Bernardo: standing up, they looked like a piano), and since Dec 28, 2026
 * each line floats: it has a length of its own and a place of its own across the window, clear of both edges, and only
 * the slab and the ground line run from edge to edge (Bernardo, from a frame he caught mid drawing). It is decoration, so it says nothing
 * to a screen reader, and it is on the case study page only.
 *
 * Every study has its own: its address is the seed, so the same study always gets the same wave, the same five lengths
 * and places and the same order of drawing (from the slab down or from the ground up), and a new study gets one of its
 * own with nothing to set. Every piece is drawn from both of its own ends in to its middle (Bernardo, Dec 28, 2026; until
 * then a study drew one of four ways across). Nothing is random at view time and the stylesheet draws it (.case-anchor), wave included.
 * The one script turns the lines over around the pointer (AnchorBand).
 */

/** Where the wave starts: twelfths of a full turn. */
export const PHASES = 12;
/** How fast the wave turns from one line to the next: six speeds. */
export const TURNS = 6;
/** Lines in the stack. */
export const LINES = 5;
/** The shortest a line gets, as a share of the window's width (Bernardo's setting on the sketch, Dec 28, 2026). */
export const SHORTEST = 0.3;

/**
 * How far every line's ends stay from the window's edges, as a share of its width: he disliked lines that ran from end
 * to end of the window, so none touches an edge and the longest is 95 percent.
 */
export const CLEAR = 0.025;

/**
 * `at` is the line's place, counted down from the slab; `step` is how many lines are drawn before it. `from` and `to`
 * are where it starts and stops across the window, in percent to one decimal.
 */
export type Line = { at: number; step: number; from: number; to: number };
export type Anchor = { rise: boolean; phase: number; turn: number; lines: Line[] };

/** A stream of numbers from 0 to 1 that is the same every time for one text. */
function seeded(text: string) {
  let h = 2166136261;
  for (const c of text) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => {
    h = (h + 0x6d2b79f5) | 0;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A study's anchor, from its address alone. */
export function anchorOf(slug: string): Anchor {
  const next = seeded(slug);
  // The first and third numbers picked the way across and the weave until Dec 28, 2026. They are still taken, so every
  // study keeps the wave it had.
  next();
  const rise = next() < 0.5;
  next();
  const phase = Math.floor(next() * PHASES);
  const turn = Math.floor(next() * TURNS);
  // The lengths: the room from the shortest to the longest is cut into one band a line, and each line gets a band of
  // its own, in an order the seed deals. So every stack has a short line (30 to 43 percent) and a long one (82 to 95),
  // with one in each band between (Bernardo: "more variety in line length"). A line's place is anywhere its length
  // leaves room for, clear of both edges.
  const bands = Array.from({ length: LINES }, (_, n) => n);
  for (let n = LINES - 1; n > 0; n--) {
    const k = Math.floor(next() * (n + 1));
    [bands[n], bands[k]] = [bands[k], bands[n]];
  }
  const room = 1 - 2 * CLEAR;
  const band = (room - SHORTEST) / LINES;
  // In tenths of a percent, so a line's two ends are whole tenths and its length is theirs to the tenth.
  const lines = bands.map((place, at) => {
    const long = Math.round((SHORTEST + (place + next()) * band) * 1000);
    const from = Math.round(CLEAR * 1000 + next() * (room * 1000 - long));
    return { at, step: rise ? LINES - 1 - at : at, from: from / 10, to: (from + long) / 10 };
  });
  return { rise, phase, turn, lines };
}

export function HeaderAnchor({ slug }: { slug: string }) {
  const { rise, phase, turn, lines } = anchorOf(slug);
  return (
    <AnchorBand className="case-anchor" data-rise={rise ? "" : undefined} data-phase={phase} data-turn={turn} aria-hidden="true">
      <i className="case-anchor-slab" />
      {lines.map(({ at, step, from, to }) => (
        <span key={at} style={{ "--at": at, "--step": step, "--from": from, "--to": to } as CSSProperties} />
      ))}
      <i className="case-anchor-foot" />
    </AnchorBand>
  );
}
