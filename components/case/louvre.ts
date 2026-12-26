/**
 * The header anchor's answer to the pointer (Bernardo, Dec 25, 2026: "I like Louvre"): the lines turn over near it like
 * blinds, so a thick one goes thin there and a thin one goes thick, and they turn back slowly enough to leave a wake.
 * The sums only; AnchorBand.tsx reads the pointer and cuts the lines to them.
 */

/** The thinnest line, and the air the thickest leaves in its room, in px: the stylesheet's own. */
const THIN = 1.5;
const AIR = 2;
/** How fast a line turns to the pointer and how slowly it turns back, in ms: the time to cover two thirds of the way. */
const TO = 60;
const BACK = 260;
/** Below this a line has arrived. */
const DONE = 0.002;

/** How far over a line is turned, 0 to 1, at `distance` px from the pointer: all the way in the middle half of `reach`. */
export function turnAt(distance: number, reach: number) {
  const n = Math.min(1, Math.max(0, 2 * (1 - Math.abs(distance) / reach)));
  return n * n * (3 - 2 * n);
}

/** One frame of a line turning from `now` toward `goal`, the same at any frame rate. */
export function turning(now: number, goal: number, ms: number) {
  const next = goal + (now - goal) * Math.exp(-ms / (goal > now ? TO : BACK));
  return Math.abs(next - goal) < DONE ? goal : next;
}

/** How thick a line that is `thick` px at rest is where it is turned `turn` of the way over, with `room` px from line to line. */
export function thickAt(thick: number, room: number, turn: number) {
  const over = THIN + room - AIR - thick;
  return thick + (over - thick) * turn;
}

/** The turn is worked out every so many px across the band, and is a straight run between two of those places. */
export const GAP = 8;

/**
 * A line's outline as a clip-path, or null while none of it is turned. `turns` holds the turn at every GAP px from the
 * band's left edge. The line runs from `left` for `width` px, and its box stands `pad` px past it, above and below.
 */
export function outline({ left, width, thick }: { left: number; width: number; thick: number }, turns: ArrayLike<number>, room: number, pad: number) {
  const first = Math.max(0, Math.floor(left / GAP));
  const last = Math.min(turns.length - 1, Math.ceil((left + width) / GAP));
  const top: string[] = [];
  const foot: string[] = [];
  let turned = false;
  for (let n = first; n <= last; n++) {
    if (turns[n]) turned = true;
    // Where the line stands straight only its ends count.
    if (n > first && n < last && !turns[n - 1] && !turns[n] && !turns[n + 1]) continue;
    const x = Math.min(width, Math.max(0, n * GAP - left)).toFixed(1);
    const half = thickAt(thick, room, turns[n]) / 2;
    top.push(`${x}px ${(pad + thick / 2 - half).toFixed(2)}px`);
    foot.unshift(`${x}px ${(pad + thick / 2 + half).toFixed(2)}px`);
  }
  return turned ? `polygon(${[...top, ...foot].join(", ")})` : null;
}
