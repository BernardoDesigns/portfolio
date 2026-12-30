/**
 * What a step in the session's history changed, in the words its row shows (docs/specs/session-history.md, criterion
 * 13). Read from the difference between the page before the step and after it. Pure: no Puck, no browser.
 */

type Block = { type?: string; props?: Record<string, unknown> & { id?: unknown } };
export type StepData = { root?: { props?: Record<string, unknown> }; content?: unknown; zones?: unknown };

/** The Add menu's words for each kind of block (lib/puck/frames.tsx BLOCK_NAMES), as a row says them. */
const KINDS: Record<string, string> = {
  SectionHeading: "a section heading",
  RichText: "a text block",
  Image: "an image",
  Video: "a video",
  BeforeAfter: "a before / after",
  SlideShow: "a slide show",
  Embed: "an embed",
  Divider: "a divider",
  Spacer: "a spacer",
};
const kindOf = (block: Block | undefined) => KINDS[block?.type ?? ""] ?? "a block";

export const STEP_WORDS = {
  typed: "Typed in a text block",
  caption: "Changed a caption",
  settings: "Changed settings",
  other: "Edited the page",
  added: (block: Block | undefined) => `Added ${kindOf(block)}`,
  removed: (block: Block | undefined) => `Removed ${kindOf(block)}`,
  moved: (block: Block | undefined, up: boolean) => `Moved ${kindOf(block)} ${up ? "up" : "down"}`,
  restored: (time: string) => `Restored ${time}`,
} as const;

/** The study's own settings (Page > Settings): set in a popover, not typed on the page. */
const ROOT_SETTINGS = new Set(["order", "hidden", "offSite", "seo"]);
/** A block's words typed on the page that are not a Text block's or a caption: they read as "Edited the page". */
const TYPED_ON_PAGE: Record<string, Set<string>> = { SectionHeading: new Set(["eyebrow", "title"]) };

const blocksOf = (data: StepData | undefined): Block[] => (Array.isArray(data?.content) ? (data.content as Block[]) : []);
const idOf = (block: Block) => String(block?.props?.id ?? "");
const same = (a: unknown, b: unknown) => a === b || JSON.stringify(a) === JSON.stringify(b);
const changedKeys = (a: Record<string, unknown> = {}, b: Record<string, unknown> = {}) =>
  [...new Set([...Object.keys(a), ...Object.keys(b)])].filter((key) => !same(a[key], b[key]));

/** A slide show's slides differ only in their captions. */
function onlySlideCaptions(a: unknown, b: unknown) {
  if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) return false;
  return a.every((slide, i) => changedKeys(slide as Record<string, unknown>, b[i] as Record<string, unknown>).every((key) => key === "caption"));
}

function blockChange(before: Block, after: Block): string {
  const keys = changedKeys(before.props, after.props);
  if (keys.every((key) => key === "caption" || (key === "slides" && onlySlideCaptions(before.props?.slides, after.props?.slides)))) return STEP_WORDS.caption;
  if (after.type === "RichText" && keys.every((key) => key === "doc")) return STEP_WORDS.typed;
  if (keys.some((key) => TYPED_ON_PAGE[after.type ?? ""]?.has(key))) return STEP_WORDS.other;
  return STEP_WORDS.settings;
}

/**
 * The row's words for the step from `before` to `after`, or null when the page is the same. `selected`: the id of the
 * block selected in the step, which is the one a move names.
 */
export function nameStep(before: StepData | undefined, after: StepData | undefined, selected?: string | null): string | null {
  const [was, is] = [blocksOf(before), blocksOf(after)];
  const [wasIds, isIds] = [was.map(idOf), is.map(idOf)];
  const added = is.filter((block) => !wasIds.includes(idOf(block)));
  const removed = was.filter((block) => !isIds.includes(idOf(block)));
  const rootKeys = changedKeys(before?.root?.props, after?.root?.props);
  const zonesSame = same(before?.zones ?? {}, after?.zones ?? {});

  if (added.length || removed.length) {
    if (added.length + removed.length > 1 || rootKeys.length || !zonesSame) return STEP_WORDS.other;
    return added.length ? STEP_WORDS.added(added[0]) : STEP_WORDS.removed(removed[0]);
  }

  const changed = is.filter((block) => !same(block, was[wasIds.indexOf(idOf(block))]));
  const reordered = isIds.some((id, at) => id !== wasIds[at]);
  if (reordered) {
    if (changed.length || rootKeys.length || !zonesSame) return STEP_WORDS.other;
    // The block he moved is the selected one. With none, the one that travelled furthest; a swap names the one that went up.
    const travel = (id: string) => isIds.indexOf(id) - wasIds.indexOf(id);
    const moved = selected && travel(selected) !== 0 ? selected : [...isIds].sort((a, b) => Math.abs(travel(b)) - Math.abs(travel(a)) || travel(a) - travel(b))[0];
    return STEP_WORDS.moved(is[isIds.indexOf(moved)], travel(moved) < 0);
  }

  if (!changed.length && !rootKeys.length) return zonesSame ? null : STEP_WORDS.other;
  if (changed.length > 1 || (changed.length && rootKeys.length) || !zonesSame) return STEP_WORDS.other;
  if (changed.length) return blockChange(was[wasIds.indexOf(idOf(changed[0]))], changed[0]);
  return rootKeys.every((key) => ROOT_SETTINGS.has(key)) ? STEP_WORDS.settings : STEP_WORDS.other;
}

/** "3:13 PM", or "Dec 29, 3:13 PM" for a time on another day than `now`. The browser's own zone, American form. */
export function stepTime(at: number, now = Date.now()): string {
  const [when, today] = [new Date(at), new Date(now)];
  const time = when.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
  if (when.toDateString() === today.toDateString()) return time;
  return `${when.toLocaleDateString("en-US", { month: "short", day: "numeric" })}, ${time}`;
}
