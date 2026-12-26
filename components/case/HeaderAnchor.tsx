import type { CSSProperties } from "react";
import { AnchorBand } from "./AnchorBand";

/**
 * The header anchor (Bernardo, Dec 25, 2026): lines laid across the window where a case study's picture used to be. A
 * slab runs over a stack of straight lines, seven high (five on a phone), whose weight swells and thins down the stack
 * in a wave. They lie flat since Dec 26, 2026 (Bernardo: standing up, they looked like a piano). It is decoration, so it
 * says nothing to a screen reader, and it is on the case study page only.
 *
 * Every study has its own: its address is the seed, so the same study always gets the same wave and the same way of
 * being drawn (16 ways: 4 directions, lines that follow the slab down or climb to it, all one way or every other one the
 * other way), and a new study gets one of its own with nothing to set. Nothing is random at view time and the
 * stylesheet draws it (.case-anchor), wave included. The one script turns the lines over around the pointer (AnchorBand).
 */

/** How the drawing crosses the page. */
export const WAYS = ["ltr", "rtl", "out", "in"] as const;
export type Way = (typeof WAYS)[number];
/** Where the wave starts: twelfths of a full turn. */
export const PHASES = 12;
/** How fast the wave turns from one line to the next: six speeds. */
export const TURNS = 6;
/** Lines in the stack. A phone shows the first five: the rest are marked for wider windows. */
export const LINES = 7;
export const PHONE_LINES = 5;

/** Where a run starts. A run from both edges in is two halves that meet in the middle. */
export type From = "left" | "right" | "middle" | "left-half" | "right-half";
const FROM: Record<Way, From[]> = { ltr: ["left"], rtl: ["right"], out: ["middle"], in: ["left-half", "right-half"] };
/** The other way, for every other line of a weave. */
const BACK: Record<Way, Way> = { ltr: "rtl", rtl: "ltr", out: "in", in: "out" };

/** `at` is the line's place, counted down from the slab; `step` is how many lines are drawn before it. */
export type Line = { at: number; step: number; way: Way };
export type Anchor = { way: Way; rise: boolean; weave: boolean; phase: number; turn: number; lines: Line[] };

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
  const way = WAYS[Math.floor(next() * WAYS.length)];
  const rise = next() < 0.5;
  const weave = next() < 0.5;
  const phase = Math.floor(next() * PHASES);
  const turn = Math.floor(next() * TURNS);
  const lines = Array.from({ length: LINES }, (_, at) => ({ at, step: rise ? LINES - 1 - at : at, way: weave && at % 2 ? BACK[way] : way }));
  return { way, rise, weave, phase, turn, lines };
}

/** `fit` is the title's headlineFit, so the band stands as tall as the headline's capitals. In the editor FitHeadline sets it on the header instead. */
export function HeaderAnchor({ slug, fit }: { slug: string; fit?: number }) {
  const { way, rise, phase, turn, lines } = anchorOf(slug);
  return (
    <AnchorBand className="case-anchor" data-rise={rise ? "" : undefined} data-phase={phase} data-turn={turn} style={fit === undefined ? undefined : ({ "--headline-fit": fit } as CSSProperties)} aria-hidden="true">
      {FROM[way].map((from) => <i key={from} className="case-anchor-slab" data-from={from} />)}
      {lines.flatMap(({ at, step, way }) =>
        FROM[way].map((from) => <span key={`${at} ${from}`} data-from={from} data-wide={at >= PHONE_LINES ? "" : undefined} style={{ "--at": at, "--step": step } as CSSProperties} />),
      )}
      {FROM[way].map((from) => <i key={from} className="case-anchor-foot" data-from={from} />)}
    </AnchorBand>
  );
}
