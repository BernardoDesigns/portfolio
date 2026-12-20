import type { Step } from "../content/publish-steps";

/**
 * The publish walk: what a refused Publish asked for, one step at a time (docs/specs/publish-walk.md). done: the keys
 * the editor has seen fixed since. at: the step in front of the person. A Vimeo link or a picture from another study
 * stays open until the next Publish checks it.
 */
export type Walk = { steps: Step[]; done: string[]; at: number; mode: "one" | "all" };

export const startWalk = (steps: Step[]): Walk => ({ steps, done: [], at: 0, mode: "one" });

/** After an edit: each step the schema no longer asks for is done, and one it asks for again is open again. */
export function recheck(walk: Walk, still: Step[]): Walk {
  const open = new Set(still.map((step) => step.key));
  const done = walk.steps.filter((step) => step.local && !open.has(step.key)).map((step) => step.key);
  return done.length === walk.done.length && done.every((key, i) => key === walk.done[i]) ? walk : { ...walk, done };
}

export const isDone = (walk: Walk, i: number): boolean => walk.done.includes(walk.steps[i]?.key);

/** The next open step after `from`, going round; none when everything is done. */
export function nextOpen(walk: Walk, from: number): number | null {
  const n = walk.steps.length;
  for (let k = 1; k <= n; k++) {
    const i = (from + k) % n;
    if (!isDone(walk, i)) return i;
  }
  return null;
}

/** Every step done: the walk says so and Publish is next. */
export const allDone = (walk: Walk): boolean => walk.steps.every((_, i) => isDone(walk, i));
