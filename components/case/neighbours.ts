/** A study one step along the index, as the end of a case study links to it. `position` is its row number in the index. */
export type Neighbour = { slug: string; title: string; position: number };

/**
 * The studies before and after `slug` in `order` (the home index's order, Bernardo, Dec 18, 2026). The ends wrap, so the
 * last study's Next is the first and there is always somewhere to go. One study alone has no neighbours.
 */
export function neighboursOf(order: readonly { slug: string; title: string }[], slug: string): { previous?: Neighbour; next?: Neighbour } {
  const at = order.findIndex((study) => study.slug === slug);
  if (at === -1 || order.length < 2) return {};
  const pick = (i: number): Neighbour => {
    const n = (i + order.length) % order.length;
    return { ...order[n], position: n + 1 };
  };
  return { previous: pick(at - 1), next: pick(at + 1) };
}
