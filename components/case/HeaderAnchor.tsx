import type { CSSProperties } from "react";
import { AnchorBand } from "./AnchorBand";

/**
 * The header anchor (Bernardo, Dec 25, 2026): sun fins drawn across the window where a case study's picture used to be.
 * A slab runs over a row of fins, four to a column, whose thickness swells and thins across the page in a wave. It is
 * decoration, so it says nothing to a screen reader, and it is on the case study page only.
 *
 * Every study has its own: its address is the seed, so the same study always gets the same wave and the same way of
 * being drawn (16 ways: 4 directions, fins that drop or rise, all one way or every other one the other way), and a new
 * study gets one of its own with nothing to set. Nothing is random at view time and the stylesheet draws it
 * (.case-anchor), wave included. The one script turns the fins over around the pointer (AnchorBand).
 */

/** How the drawing crosses the page. */
export const WAYS = ["ltr", "rtl", "out", "in"] as const;
export type Way = (typeof WAYS)[number];
/** Where the wave starts: twelfths of a full turn. */
export const PHASES = 12;
/** How fast the wave turns from one fin to the next: six speeds. */
export const TURNS = 6;
/** Fins to a column. A phone shows every other one. */
export const PER_COLUMN = 4;
/** Columns of fins drawn to each side of the 12, for the widest windows: 8 columns is 853px of margin a side. */
const REACH = 8;
const COLUMNS = 12;

/** `at` and `step` count fins, four to a column: where the fin stands from the header's left edge, and how long it waits. */
export type Fin = { at: number; step: number };
/** `weave`: every other fin stands the other way. */
export type Anchor = { way: Way; rise: boolean; weave: boolean; phase: number; turn: number; fins: Fin[] };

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

/** How many fins a fin waits before it is drawn, counted the way the drawing travels. The margins go with the nearest edge. */
function stepOf(way: Way, at: number) {
  const across = COLUMNS * PER_COLUMN;
  const inside = Math.min(across, Math.max(0, at));
  const fromMiddle = Math.abs(inside - across / 2);
  return { ltr: inside, rtl: across - inside, out: fromMiddle, in: across / 2 - fromMiddle }[way];
}

/** A study's anchor, from its address alone. */
export function anchorOf(slug: string): Anchor {
  const next = seeded(slug);
  const way = WAYS[Math.floor(next() * WAYS.length)];
  const rise = next() < 0.5;
  const weave = next() < 0.5;
  const phase = Math.floor(next() * PHASES);
  const turn = Math.floor(next() * TURNS);
  const fins: Fin[] = [];
  for (let at = -REACH * PER_COLUMN; at <= (COLUMNS + REACH) * PER_COLUMN; at++) fins.push({ at, step: stepOf(way, at) });
  return { way, rise, weave, phase, turn, fins };
}

export function HeaderAnchor({ slug }: { slug: string }) {
  const { way, rise, weave, phase, turn, fins } = anchorOf(slug);
  return (
    <AnchorBand className="case-anchor" data-way={way} data-rise={rise ? "" : undefined} data-weave={weave ? "" : undefined} data-phase={phase} data-turn={turn} aria-hidden="true">
      {/* The slab and the ground line. From both edges in, each is two halves that meet in the middle. */}
      <i className="case-anchor-slab" />
      {way === "in" && <i className="case-anchor-slab" />}
      {fins.map(({ at, step }) => (
        <span key={at} style={{ "--at": at, "--step": step } as CSSProperties} />
      ))}
      <i className="case-anchor-foot" />
      {way === "in" && <i className="case-anchor-foot" />}
    </AnchorBand>
  );
}
