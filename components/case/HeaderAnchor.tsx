import type { CSSProperties } from "react";

/**
 * The header anchor (Bernardo, Dec 25, 2026): a colonnade drawn across the window where a case study's picture used to
 * be. A slab runs over columns that stand on the page's seams, with panels hanging in some of the bays. It is decoration,
 * so it says nothing to a screen reader, and it is on the case study page only.
 *
 * Every study has its own: its address is the seed, so the same study always gets the same columns, the same panels and
 * the same way of being drawn (16 ways: 4 directions, columns that drop or rise, columns or panels first), and a new study gets one of its own with nothing to set. Nothing is random at view time
 * and no script runs: the stylesheet draws it (.case-anchor).
 */

/** How the drawing crosses the page. */
export const WAYS = ["ltr", "rtl", "out", "in"] as const;
export type Way = (typeof WAYS)[number];
const POSTS = ["thin", "thin", "mid", "mid", "thick"] as const;
/** How far a panel hangs down its bay, in percent. */
const DROPS = [30, 45, 60, 100] as const;
/** A panel's strength: the window's levels, in percent. */
const TONES = [22, 22, 48, 100] as const;
/** The share of bays that hold a panel. */
const PANELS = 0.42;
/** Seams drawn to each side of the 12 columns, for the widest windows: 8 columns is 853px of margin a side. */
const REACH = 8;
const COLUMNS = 12;

export type Bay = { at: number; step: number; post: (typeof POSTS)[number]; panel?: { drop: (typeof DROPS)[number]; tone: (typeof TONES)[number] } };
/** `panelsFirst`: the panels hang before the columns stand, not after. */
export type Anchor = { way: Way; rise: boolean; panelsFirst: boolean; bays: Bay[] };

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

/** How many columns a seam waits before it is drawn, counted the way the drawing travels. The margins go with the nearest edge. */
function stepOf(way: Way, at: number) {
  const inside = Math.min(COLUMNS, Math.max(0, at));
  const fromMiddle = Math.abs(inside - COLUMNS / 2);
  return { ltr: inside, rtl: COLUMNS - inside, out: fromMiddle, in: COLUMNS / 2 - fromMiddle }[way];
}

/** A study's anchor, from its address alone. */
export function anchorOf(slug: string): Anchor {
  const next = seeded(slug);
  const pick = <T,>(from: readonly T[]) => from[Math.floor(next() * from.length)];
  const way = pick(WAYS);
  const rise = next() < 0.5;
  const panelsFirst = next() < 0.5;
  const bays: Bay[] = [];
  for (let at = -REACH; at <= COLUMNS + REACH; at++) {
    const panel = next() < PANELS ? { drop: pick(DROPS), tone: pick(TONES) } : undefined;
    bays.push({ at, step: stepOf(way, at), post: pick(POSTS), panel });
  }
  return { way, rise, panelsFirst, bays };
}

export function HeaderAnchor({ slug }: { slug: string }) {
  const { way, rise, panelsFirst, bays } = anchorOf(slug);
  return (
    <div className="case-anchor" data-way={way} data-rise={rise ? "" : undefined} data-panels-first={panelsFirst ? "" : undefined} aria-hidden="true">
      {/* The slab and the ground line. From both edges in, each is two halves that meet in the middle. */}
      <i className="case-anchor-slab" />
      {way === "in" && <i className="case-anchor-slab" />}
      {bays.map(({ at, step, post, panel }) => (
        <span key={at} data-post={post} style={{ "--at": at, "--step": step } as CSSProperties}>
          {panel && <b data-drop={panel.drop} data-tone={panel.tone} />}
        </span>
      ))}
      <i className="case-anchor-foot" />
      {way === "in" && <i className="case-anchor-foot" />}
    </div>
  );
}
