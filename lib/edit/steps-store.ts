/**
 * The session's undo steps for one study, kept in the tab's own storage so they last through a refresh
 * (docs/specs/session-history.md, criteria 1, 7, 9 and 10). The tab's storage goes when the tab closes, and no other
 * tab reads it. Pure but for the Storage it is handed.
 */

export type KeptData = { root?: unknown; content?: unknown; zones?: unknown };
/** One step: the page as it was after it, when it was made, and the words its row shows (null: the page did not change). */
export type KeptStep = { id: string; at: number; name: string | null; data: KeptData };
export type Kept = {
  /** When this tab first opened the study, or when its history last started over. */
  opened: number;
  /** Older steps have fallen off the far end: the last row is the earliest kept, not the open. */
  trimmed: boolean;
  /** The step the page is at. */
  index: number;
  steps: KeptStep[];
};

export const STEP_CAP = 100;
const PREFIX = "edit-steps:";
const keyOf = (slug: string) => `${PREFIX}${slug}`;

/** The newest `cap` steps, never without the step the page is at. */
export function newest(kept: Kept, cap = STEP_CAP): Kept {
  if (kept.steps.length <= cap) return kept;
  // With the page far back among them, the steps from it on are the ones kept, and the newest under Redo fall off.
  const from = Math.max(0, Math.min(kept.steps.length - cap, kept.index));
  return { ...kept, trimmed: kept.trimmed || from > 0, index: kept.index - from, steps: kept.steps.slice(from, from + Math.max(cap, 1)) };
}

/**
 * As text. Steps of one session share nearly all their blocks, so each distinct block is written once and a step lists
 * its blocks by number: a hundred steps of a study take about the room of two.
 */
export function pack(kept: Kept): string {
  const parts: string[] = [];
  const seen = new Map<string, number>();
  const part = (value: unknown) => {
    const text = JSON.stringify(value ?? null);
    let at = seen.get(text);
    if (at === undefined) {
      at = parts.push(text) - 1;
      seen.set(text, at);
    }
    return at;
  };
  const steps = kept.steps.map(({ id, at, name, data }) => ({
    id,
    at,
    name,
    root: part(data.root),
    zones: part(data.zones),
    content: Array.isArray(data.content) ? data.content.map(part) : part(data.content),
  }));
  return JSON.stringify({ v: 1, opened: kept.opened, trimmed: kept.trimmed, index: kept.index, parts, steps });
}

/** Back from text, or null for anything that is not a list of steps this code wrote. */
export function unpack(text: string | null | undefined): Kept | null {
  if (!text) return null;
  try {
    const raw = JSON.parse(text) as { v?: unknown; opened?: unknown; trimmed?: unknown; index?: unknown; parts?: unknown; steps?: unknown };
    if (raw.v !== 1 || !Array.isArray(raw.parts) || !Array.isArray(raw.steps) || raw.steps.length === 0) return null;
    const parts = raw.parts as string[];
    const read = (at: unknown) => {
      if (typeof at !== "number" || typeof parts[at] !== "string") throw new Error("part");
      return JSON.parse(parts[at]) as unknown;
    };
    const steps = (raw.steps as { id?: unknown; at?: unknown; name?: unknown; root?: unknown; zones?: unknown; content?: unknown }[]).map((step) => {
      if (typeof step.id !== "string" || typeof step.at !== "number") throw new Error("step");
      return {
        id: step.id,
        at: step.at,
        name: typeof step.name === "string" ? step.name : null,
        data: { root: read(step.root), zones: read(step.zones), content: Array.isArray(step.content) ? step.content.map(read) : read(step.content) },
      };
    });
    const index = typeof raw.index === "number" && raw.index >= 0 && raw.index < steps.length ? raw.index : steps.length - 1;
    return { opened: typeof raw.opened === "number" ? raw.opened : steps[0].at, trimmed: raw.trimmed === true, index, steps };
  } catch {
    return null;
  }
}

/** The tab's storage, or none: a browser may refuse it outright. */
export function tabStore(): Storage | undefined {
  try {
    return typeof window === "undefined" ? undefined : window.sessionStorage;
  } catch {
    return undefined;
  }
}

export function readSteps(store: Storage | undefined, slug: string): Kept | null {
  try {
    return unpack(store?.getItem(keyOf(slug)));
  } catch {
    return null;
  }
}

export function clearSteps(store: Storage | undefined, slug: string) {
  try {
    store?.removeItem(keyOf(slug));
  } catch {
    // Nothing kept is what was asked for.
  }
}

/**
 * Keeps the newest steps. Storage full: other studies' steps in this tab go first, then the older half of this study's
 * is left out, once. False when nothing could be kept, and then nothing of this study is left in storage.
 */
export function writeSteps(store: Storage | undefined, slug: string, kept: Kept): boolean {
  if (!store) return false;
  const key = keyOf(slug);
  const capped = newest(kept);
  const put = (what: Kept) => {
    try {
      store.setItem(key, pack(what));
      return true;
    } catch {
      return false;
    }
  };
  if (put(capped)) return true;
  try {
    const others = Array.from({ length: store.length }, (_, at) => store.key(at)).filter((name): name is string => !!name && name.startsWith(PREFIX) && name !== key);
    others.forEach((name) => store.removeItem(name));
    if (others.length && put(capped)) return true;
  } catch {
    // Falls through to the half.
  }
  const half = newest(capped, Math.max(1, Math.ceil(capped.steps.length / 2)));
  if (half !== capped && put(half)) return true;
  clearSteps(store, slug);
  return false;
}
