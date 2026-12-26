/**
 * The header anchor's answer to the pointer (Bernardo, Dec 25, 2026: "I like Louvre"): the fins near it turn over like
 * blinds, so a thick one goes thin and a thin one goes thick, and they turn back slowly enough to leave a wake.
 * The sums only; AnchorBand.tsx reads the pointer and sets them on the fins.
 */

/** The thinnest fin, and the share of the room between two fins that the thickest adds to it: the stylesheet's own. */
const THIN = 1.5;
const SWELL = 0.78;
/** How fast a fin turns to the pointer and how slowly it turns back, in ms: the time to cover two thirds of the way. */
const TO = 60;
const BACK = 260;
/** Below this a fin has arrived. */
const DONE = 0.002;

/** How far over a fin is turned, 0 to 1, at `distance` px from the pointer: all the way in the middle half of `reach`. */
export function turnAt(distance: number, reach: number) {
  const n = Math.min(1, Math.max(0, 2 * (1 - Math.abs(distance) / reach)));
  return n * n * (3 - 2 * n);
}

/** One frame of a fin turning from `now` toward `goal`, the same at any frame rate. */
export function turning(now: number, goal: number, ms: number) {
  const next = goal + (now - goal) * Math.exp(-ms / (goal > now ? TO : BACK));
  return Math.abs(next - goal) < DONE ? goal : next;
}

/** How thick a fin that stands `thick` px is when it is turned `turn` of the way over, with `room` px from fin to fin. */
export function thickAt(thick: number, room: number, turn: number) {
  const over = 2 * THIN + SWELL * room - thick;
  return thick + (over - thick) * turn;
}
