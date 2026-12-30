import { useSyncExternalStore } from "react";

/**
 * Several blocks picked at once (Bernardo, Dec 29, 2026: "shift click to select multiple content blocks and duplicate
 * them"). Puck's own selection is one place, and stays the block last clicked: the menu hangs from it. This is the list
 * around it, by block id, in the order they were picked. Fewer than two is no list at all. The canvas and the menu are
 * drawn in different windows by the one script, so both read it here.
 */
let picked: readonly string[] = [];
const NONE: readonly string[] = [];
const listeners = new Set<() => void>();

function set(next: readonly string[]) {
  const kept = next.length > 1 ? next : NONE;
  if (kept === picked || (kept.length === picked.length && kept.every((id, at) => id === picked[at]))) return;
  picked = kept;
  for (const listener of listeners) listener();
}

export const picks = {
  get: () => picked,
  clear: () => set(NONE),
  /**
   * A shift click on `id` while `selected` is Puck's selected block (if any). The first one picks the selected block and
   * this one; after that it adds this one, or lets it go if it was picked. Answers the block Puck should select now:
   * this one, or the last still picked when this one was let go.
   */
  toggle(id: string, selected: string | undefined): string {
    const from = picked.length ? picked : selected && selected !== id ? [selected] : [];
    if (!from.includes(id)) {
      set([...from, id]);
      return id;
    }
    const rest = from.filter((other) => other !== id);
    set(rest);
    return rest.at(-1) ?? id;
  },
  /** The picked blocks that are still on the page, in page order. */
  inOrder: (ids: readonly string[]) => ids.filter((id) => picked.includes(id)),
  set,
};

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};

/** The picked blocks' ids, for a component that draws them. */
export const usePicked = () => useSyncExternalStore(subscribe, picks.get, () => NONE);

type Block = { type: string; props: { id: string } & Record<string, unknown> };

/**
 * The page's blocks with a copy of every picked one, the copies together under the last picked block and in page order,
 * each with an id of its own. Answers the new list and the copies' ids, or null when fewer than two are still there.
 */
export function withCopies<B extends Block>(content: readonly B[], ids: readonly string[], newId: (type: string) => string): { content: B[]; copies: string[]; at: number } | null {
  const chosen = content.filter((block) => ids.includes(block.props.id));
  if (chosen.length < 2) return null;
  const after = content.findLastIndex((block) => ids.includes(block.props.id));
  const copies = chosen.map((block) => ({ ...structuredClone(block), props: { ...structuredClone(block.props), id: newId(block.type) } }) as B);
  return { content: [...content.slice(0, after + 1), ...copies, ...content.slice(after + 1)], copies: copies.map((block) => block.props.id), at: after + copies.length };
}

/**
 * The page's blocks with every picked one a place up or down (Bernardo, Dec 30, 2026: "shift click multiple content
 * block and move them with the up and down arrows"). They move as a set: each goes one place, so blocks picked apart
 * stay as far apart, and the block they pass ends up on their other side. Answers null when fewer than two are still
 * there, or when the first of them is at the top (up) or the last at the bottom (down): then none moves.
 */
export function withMoved<B extends Block>(content: readonly B[], ids: readonly string[], by: -1 | 1): B[] | null {
  const at = content.flatMap((block, index) => (ids.includes(block.props.id) ? [index] : []));
  if (at.length < 2 || (by < 0 ? at[0] === 0 : at.at(-1) === content.length - 1)) return null;
  const moved = [...content];
  // From the leading end, so each one steps into a place the one before it has just left or an unpicked block holds.
  for (const index of by < 0 ? at : at.toReversed()) [moved[index + by], moved[index]] = [moved[index], moved[index + by]];
  return moved;
}
