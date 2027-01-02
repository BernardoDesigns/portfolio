/**
 * The proofread at Publish (docs/specs/proofread-at-publish.md), the part with no server and no browser in it: which
 * words of a study are read, what a slip is, and how a fix he ticked is written. Bernardo, Jan 2, 2027: "never change
 * a word I haven't seen and approved first". So a fix is written only where its words are found exactly once, as they
 * were read, and every field no fix names is left as the very value it was.
 */

/** One run of words the reader is given: `id` names its slot in the study, `where` is the row's place in his words. */
export type Field = { id: string; where: string; text: string };
/** What the reader answers with. word: the slip itself ("vibe-coded"). before and after: the span to write. */
export type RawSlip = { field: string; before: string; after: string; word: string; doubt: boolean };
/** A slip that passed the server's check, as a row of the list. doubt: the reader isn't sure, so it opens unticked. */
export type Slip = RawSlip & { id: string; where: string };
export type Fix = Pick<Slip, "id" | "field" | "before" | "after">;
export type ReadResult = { ok: true; slips: Slip[] } | { ok: false; why: "failed" | "long" };

/** Stored rich text: a paragraph's runs, a list's items, and so on down. */
type Node = { type?: string; text?: string; marks?: unknown[]; content?: Node[] };
type Value = string | Node;
type Block = { type?: string; props?: Record<string, unknown> };
type Study = { root?: { props?: Record<string, unknown> }; content?: Block[] };

/** The most words one read takes: past it the study publishes unread, and says so. */
export const MAX_WORDS = 12_000;
/** What one fix may span and add: a slip is a word or a few, never a sentence rewritten. */
export const MAX_BEFORE = 200;
export const MAX_GROWTH = 60;
export const MAX_SLIPS = 60;
export const MAX_KEPT = 500;
/** The longest a kept word is: a word or a short run of them, on one line. */
export const MAX_WORD = 80;

const isDoc = (value: unknown): value is Node => typeof value === "object" && value !== null && (value as Node).type === "doc";
const isValue = (value: unknown): value is Value => (typeof value === "string" && value.trim() !== "") || isDoc(value);

/** The blocks of words in stored rich text, in reading order: each holds runs, not other blocks. */
function linesOf(node: Node, into: Node[] = []): Node[] {
  const inside = node.content ?? [];
  if (inside.some((child) => child.type === "text" || child.type === "hardBreak")) into.push(node);
  else for (const child of inside) linesOf(child, into);
  return into;
}

/** A block's words as one string. A break inside it is a new line, so no fix can span it. */
const flat = (line: Node): string => (line.content ?? []).map((run) => (run.type === "text" ? (run.text ?? "") : "\n")).join("");

/** A field's words as the reader gets them: rich text one block per line. */
export const textOf = (value: unknown): string => (typeof value === "string" ? value : isDoc(value) ? linesOf(value).map(flat).join("\n") : "");

type Slot = { id: string; where: string; value: Value };

/** Every slot that is read, with its stored value: the title, the summary, then the page from the top. */
function slotsOf(doc: unknown): Slot[] {
  const study = (doc ?? {}) as Study;
  const slots: Slot[] = [];
  const add = (id: string, where: string, value: unknown) => void (isValue(value) && slots.push({ id, where, value }));
  add("title", "Title", study.root?.props?.title);
  add("summary", "Summary", study.root?.props?.summary);
  (Array.isArray(study.content) ? study.content : []).forEach((block, at) => {
    const id = block?.props?.id;
    if (typeof id !== "string" || !block.props) return;
    const place = `block ${at + 1}`;
    if (block.type === "SectionHeading") {
      add(`${id}:eyebrow`, `Eyebrow, ${place}`, block.props.eyebrow);
      add(`${id}:title`, `Heading, ${place}`, block.props.title);
    }
    if (block.type === "RichText") add(`${id}:doc`, `Text, ${place}`, block.props.doc);
    if (block.type === "Image" || block.type === "Video" || block.type === "Embed") add(`${id}:caption`, `Caption, ${place}`, block.props.caption);
    if (block.type === "SlideShow" && Array.isArray(block.props.slides)) {
      block.props.slides.forEach((slide, n) => add(`${id}:slide:${n}`, `Caption, ${place}, slide ${n + 1}`, (slide as { caption?: unknown } | null)?.caption));
    }
  });
  return slots;
}

/** What the reader is sent. */
export const fieldsOf = (doc: unknown): Field[] => slotsOf(doc).map(({ id, where, value }) => ({ id, where, text: textOf(value) }));

export const wordsIn = (fields: Field[]): number => fields.reduce((sum, field) => sum + field.text.split(/\s+/).filter(Boolean).length, 0);

/** Every place `part` starts in `whole`, places that overlap each other included. */
function starts(whole: string, part: string): number[] {
  const found: number[] = [];
  for (let at = whole.indexOf(part); at !== -1; at = whole.indexOf(part, at + 1)) found.push(at);
  return found;
}

type Place = { line: number; start: number; end: number };

/** Where `before` is in a field's value, if it is there exactly once and inside one line. */
function locate(value: Value, before: string): Place | null {
  if (!before || before.includes("\n")) return null;
  const lines = typeof value === "string" ? [value] : linesOf(value).map(flat);
  const found = lines.flatMap((text, line) => starts(text, before).map((start) => ({ line, start, end: start + before.length })));
  return found.length === 1 ? found[0] : null;
}

const overlap = (a: Place, b: Place) => a.line === b.line && a.start < b.end && b.start < a.end;

/**
 * The part of a fix that differs. The reader strikes a slip with a few words around it so it is found once; only the
 * characters that change are written, so the words around it keep their runs, and with them what is bold or a link.
 * Never empty: words added between two others take the character before them along (or the one after), so they land
 * in that character's run.
 */
function core(before: string, after: string, at: Place, fromEnd = false): { at: Place; after: string } {
  const most = Math.min(before.length, after.length);
  const same = (n: number, end: boolean) => (end ? before[before.length - 1 - n] === after[after.length - 1 - n] : before[n] === after[n]);
  // Words added where the ones around them repeat a letter ("went the" to "went to the") can be read as going in at
  // two places: counted from the start by default, from the end when asked.
  let first = 0;
  while (first < most && same(first, fromEnd)) first += 1;
  let second = 0;
  while (second < most - first && same(second, !fromEnd)) second += 1;
  let [head, tail] = fromEnd ? [second, first] : [first, second];
  if (head + tail === before.length) {
    if (head > 0) head -= 1;
    else if (tail > 0) tail -= 1;
  }
  return { at: { line: at.line, start: at.start + head, end: at.end - tail }, after: after.slice(head, after.length - tail) };
}

/** The marks every run [start, end) touches share, or null when they differ: a fix over a seam of bold or a link would move the seam. */
function lookAt(line: Node, { start, end }: Place): string | null {
  let at = 0;
  const looks = new Set<string>();
  for (const run of line.content ?? []) {
    const size = run.type === "text" ? (run.text ?? "").length : 1;
    const [from, to] = [at, at + size];
    at = to;
    // A break in the line has no look of its own: no fix reaches over one, so it is an edge like the line's end.
    if (to <= start || from >= end || run.type !== "text") continue;
    looks.add(JSON.stringify(run.marks ?? []));
  }
  return looks.size === 1 ? [...looks][0] : null;
}

/** Whether a fix leaves every seam of bold and links where it is, whichever way its added words are read. */
function oneLook(line: Node, before: string, after: string, at: Place): boolean {
  // Everything between the two ways of reading the change, the runs in the middle included.
  const text = flat(line);
  const [first, second] = [core(before, after, at), core(before, after, at, true)];
  const [a, b] = [first.at, second.at];
  let [start, end] = [Math.min(a.start, b.start), Math.max(a.end, b.end)];
  // A word is its letters, digits, apostrophes and hyphens: the comma after a bold word is not part of it.
  const WORD = /^[\p{L}\p{N}\p{M}'’-]*$/u;
  // Anything else written, a space, a comma, a bracket, a dash, could belong with what is on either side of it: both
  // are taken along, so a whole word or a full stop added at the edge of a link is refused. (Words only struck put
  // nothing new beside a seam.)
  if ([first, second].some((part) => !WORD.test(part.after))) [start, end] = [start - 1, end + 1];
  // A row shows words, so the whole of every word the change touches has to look the same: a letter added to the end
  // of a bold word joins it, and one at the edge of "ase study", half a link, is refused, since the row couldn't say
  // which side it lands on. A change that starts or ends on a space takes the word beyond it along.
  const inWord = (n: number) => n >= 0 && n < text.length && WORD.test(text[n]);
  while (inWord(start - 1)) start -= 1;
  while (inWord(end)) end += 1;
  return lookAt(line, { line: at.line, start, end }) !== null;
}

/** A line's runs with [start, end) replaced: the new words take the marks of the first run they touch. */
function spliced(line: Node, { start, end }: Place, after: string): Node {
  let at = 0;
  let placed = false;
  const content = (line.content ?? []).flatMap((run) => {
    const size = run.type === "text" ? (run.text ?? "").length : 1;
    const [from, to] = [at, at + size];
    at = to;
    if (run.type !== "text" || to <= start || from >= end) return [run];
    const text = run.text ?? "";
    const next = text.slice(0, Math.max(0, start - from)) + (placed ? "" : after) + text.slice(Math.min(end, to) - from);
    placed = true;
    return next ? [{ ...run, text: next }] : [];
  });
  return { ...line, content };
}

/** A rich text value with one line swapped for another, every other node the same object. */
function withLine(node: Node, was: Node, now: Node): Node {
  if (node === was) return now;
  if (!node.content) return node;
  const content = node.content.map((child) => withLine(child, was, now));
  return content.some((child, at) => child !== node.content![at]) ? { ...node, content } : node;
}

/**
 * The fixes written into the study's values. values: each changed field's new stored value, by field id; a field no fix
 * names is not in it. refused: the ids of fixes that could not be placed: the field is gone, the words are not there
 * exactly once, or two fixes reach for the same words. A refused fix writes nothing.
 */
export function applyFixes(doc: unknown, fixes: Fix[]): { values: Record<string, Value>; refused: string[] } {
  const slots = new Map(slotsOf(doc).map((slot) => [slot.id, slot]));
  const refused = new Set<string>();
  const placed = new Map<string, { fix: Fix; at: Place }[]>();
  for (const fix of fixes) {
    const slot = slots.get(fix.field);
    const at = slot && fix.after && !fix.after.includes("\n") ? locate(slot.value, fix.before) : null;
    // In rich text the part that changes must sit in runs that look the same, or the fix would change what is bold
    // or linked, which no row shows.
    if (!at || (typeof slot!.value !== "string" && !oneLook(linesOf(slot!.value)[at.line], fix.before, fix.after, at))) {
      refused.add(fix.id);
      continue;
    }
    placed.set(fix.field, [...(placed.get(fix.field) ?? []), { fix, at }]);
  }
  for (const list of placed.values()) {
    for (const a of list) for (const b of list) if (a !== b && overlap(a.at, b.at)) refused.add(a.fix.id);
  }
  const values: Record<string, Value> = {};
  for (const [field, list] of placed) {
    const good = list.filter(({ fix }) => !refused.has(fix.id)).sort((a, b) => b.at.line - a.at.line || b.at.start - a.at.start);
    if (!good.length) continue;
    let value = slots.get(field)!.value;
    if (typeof value === "string") {
      for (const { fix, at } of good) value = (value as string).slice(0, at.start) + fix.after + (value as string).slice(at.end);
    } else {
      // The lines as they were read: a fix is placed by its line's number, and each swap keeps the rest as it is.
      const lines = linesOf(value);
      const next = new Map<number, Node>();
      for (const { fix, at } of good) {
        const part = core(fix.before, fix.after, at);
        next.set(at.line, spliced(next.get(at.line) ?? lines[at.line], part.at, part.after));
      }
      for (const [line, now] of next) value = withLine(value as Node, lines[line], now);
    }
    values[field] = value;
  }
  return { values, refused: [...refused] };
}

/** The stored value of one field, as it stands. */
export const valueOf = (doc: unknown, field: string): Value | undefined => slotsOf(doc).find((slot) => slot.id === field)?.value;

const lower = (word: string) => word.trim().toLowerCase();

/** Spaces a row can't show: the ones that aren't the plain space, the characters with no width, and runs of two or more. */
const UNSEEN = /(?! )[\s\p{Cf}\p{Cc}\u034f\u180e\ufe00-\ufe0f]| {2,}/gu;
const unseen = (words: string) => (words.match(UNSEEN) ?? []).join("|");
const edges = (words: string) => [words.length - words.trimStart().length, words.length - words.trimEnd().length].join();
/**
 * Whether a fix changes only what its row shows. The row draws both wordings as text, where a no-break space, a doubled
 * space or a space at either end looks like nothing: a fix that adds, drops or swaps one would change what he can't see.
 */
function shown(before: string, after: string): boolean {
  if (unseen(before) !== unseen(after) || edges(before) !== edges(after)) return false;
  // The same ones in the same places, or a fix could move one along the line: between each two, as many words as
  // before, and the same letter on either side of each.
  const [was, now] = [before.split(UNSEEN), after.split(UNSEEN)];
  const words = (part: string) => part.split(" ").filter(Boolean).length;
  if (was.length === 1) return true;
  return was.every(
    (part, at) => words(part) === words(now[at]) && (at === 0 || part.at(0) === now[at].at(0)) && (at === was.length - 1 || part.at(-1) === now[at].at(-1)),
  );
}

/**
 * The reader's answer, checked before he sees a row: it names a field that was read, its words are in that field exactly
 * once, it is a word or a few and not a rewrite, it is not a word he kept, and it doesn't reach for words an earlier row
 * already holds. Anything else is dropped without a word: a row that can't be written is no use to him.
 */
export function vet(fields: Field[], raw: unknown, kept: readonly string[]): Slip[] {
  const byId = new Map(fields.map((field) => [field.id, field]));
  const left = new Set(kept.map(lower));
  const taken = new Map<string, Place[]>();
  const slips: Slip[] = [];
  for (const one of Array.isArray(raw) ? raw : []) {
    if (slips.length >= MAX_SLIPS) break;
    const { field, before, after, doubt } = (one ?? {}) as Partial<RawSlip>;
    const word = (one as Partial<RawSlip> | null)?.word;
    const from = typeof field === "string" ? byId.get(field) : undefined;
    if (!from || typeof before !== "string" || typeof after !== "string") continue;
    if (!before.trim() || !after.trim() || before === after || before.length > MAX_BEFORE || after.length > before.length + MAX_GROWTH) continue;
    if (after.includes("\n") || !shown(before, after)) continue;
    // The word that is kept if he leaves the row alone is the slip he can see in it: the reader's own name for it,
    // when that is in the words struck through and gone from the fix ("vibe-coded", never the "the" of a doubled
    // "the the", which would hide every later slip of that word). Else the struck words themselves.
    const named = typeof word === "string" ? word.trim() : "";
    const own = named && named.length <= MAX_WORD && before.includes(named) && !after.includes(named) ? named : before.trim();
    if (left.has(lower(own))) continue;
    const at = locate(from.text, before);
    // A field's text is its lines joined, so a place in it is a place in one line: locate refuses a span over two.
    if (!at) continue;
    const others = taken.get(from.id) ?? [];
    if (others.some((other) => overlap(other, at))) continue;
    taken.set(from.id, [...others, at]);
    slips.push({ id: `slip-${slips.length + 1}`, field: from.id, where: from.where, before, after, word: own, doubt: doubt === true });
  }
  return slips;
}

/** The kept words as they are stored: text only, one line and 80 characters at most, each once whatever its capitals, the newest 500. */
export function parseKept(raw: unknown): string[] {
  const all = (Array.isArray(raw) ? raw : [])
    .filter((word): word is string => typeof word === "string")
    .map((word) => word.trim())
    .filter((word) => word !== "" && word.length <= MAX_WORD && !/[\r\n]/.test(word));
  return all.filter((word, at) => all.findIndex((other, later) => later > at && lower(other) === lower(word)) === -1).slice(-MAX_KEPT);
}
