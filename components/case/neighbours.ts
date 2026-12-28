/** A study one step along the index, as the end of a case study links to it. `position` is its row number in the index. */
export type Neighbour = { slug: string; title: string; position: number; locked?: boolean };

/** A study as a row at the end of another: its slug, title and place, and whether it is behind the password. Nothing else rides along. */
const rowOf = ({ slug, title, locked }: { slug: string; title: string; locked?: boolean }, position: number): Neighbour => ({ slug, title, position, ...(locked ? { locked: true } : {}) });

/**
 * The studies before and after `slug` in `order` (the home index's order, Bernardo, Dec 18, 2026). The ends wrap, so the
 * last study's Next is the first and there is always somewhere to go. One study alone has no neighbours.
 */
export function neighboursOf(order: readonly { slug: string; title: string; locked?: boolean }[], slug: string): { previous?: Neighbour; next?: Neighbour } {
  const at = order.findIndex((study) => study.slug === slug);
  if (at === -1 || order.length < 2) return {};
  const pick = (i: number): Neighbour => {
    const n = (i + order.length) % order.length;
    return rowOf(order[n], n + 1);
  };
  return { previous: pick(at - 1), next: pick(at + 1) };
}

/**
 * A study in the index with its labels: the kind-of-work words typed in its eyebrow, the lead one first. They pick the
 * rows that end a case study (Bernardo, Dec 28, 2026: "I want the eyebrow labels to act as tags").
 */
export type Labelled = { slug: string; title: string; labels?: readonly string[]; locked?: boolean };

const sameLabel = (a: string) => (b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

type Pair = { top: number; kin: boolean; different?: number };

/**
 * The smart pair at the end of a study (Bernardo, Dec 18, 2026): `like` is more of the same kind of project, `different`
 * is a change of pace. Both read down the index from the study and wrap, so the two rows keep moving forward. `like` is
 * the next study carrying this study's lead label, then its second label, and so on; `different` is the next study
 * sharing no label at all. A study with labels but no sibling yet keeps a plain `next` on top.
 * No study is left without a way in: one that no row points at takes a row of the study before it in the index, the top
 * one when the two share a label and the bottom one when they do not, so each label stays true.
 * A study with no labels answers `{}`: the page then falls back to Previous and Next.
 */
export function kindredOf(order: readonly Labelled[], slug: string): { like?: Neighbour; next?: Neighbour; different?: Neighbour } {
  const count = order.length;
  const labelsOf = order.map((study) => (study.labels ?? []).filter((label) => label.trim() !== ""));
  const at = order.findIndex((study) => study.slug === slug);
  if (at === -1 || labelsOf[at].length === 0 || count < 3) return {};
  const shares = (a: number, b: number) => labelsOf[a].some((label) => labelsOf[b].some(sameLabel(label)));
  const pairs = order.map((_, from): Pair | undefined => {
    if (labelsOf[from].length === 0) return undefined;
    const ring = Array.from({ length: count - 1 }, (_, step) => (from + 1 + step) % count);
    const like = labelsOf[from].map((label) => ring.find((to) => labelsOf[to].some(sameLabel(label)))).find((to) => to !== undefined);
    const top = like ?? ring[0];
    return { top, kin: like !== undefined, different: ring.find((to) => to !== top && !shares(from, to)) };
  });
  for (let pass = 0; pass < count; pass++) {
    const stranded = order.findIndex((_, to) => !pairs.some((pair, from) => from !== to && (pair?.top === to || pair?.different === to)));
    const before = pairs[(stranded - 1 + count) % count];
    if (stranded === -1 || before === undefined) break;
    if (shares((stranded - 1 + count) % count, stranded)) Object.assign(before, { top: stranded, kin: true });
    else before.different = stranded;
  }
  const as = (to?: number): Neighbour | undefined => (to === undefined ? undefined : rowOf(order[to], to + 1));
  const { top, kin, different } = pairs[at] as Pair;
  return { ...(kin ? { like: as(top) } : { next: as(top) }), different: as(different) };
}
