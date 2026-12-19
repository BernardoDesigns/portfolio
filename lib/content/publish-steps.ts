import { ContentError, parseCaseStudy } from "./schema";

/**
 * One thing Publish needs before it goes, as the walk shows it. block: the element to go to (a block's id, "cover" or
 * "title"), none for a line about the whole study. key: the same slot in another check, however its words changed, so a
 * step is done when a later check no longer has its key. local: the editor can check it as it's typed (the schema
 * bar); a Vimeo link that stopped resolving or a picture from another study only Publish can see mend.
 */
export type Step = { key: string; block: string | null; where: string; fix: string; local: boolean };

const NAMES: Record<string, string> = { Image: "Image", Video: "Video", BeforeAfter: "Before / after", Embed: "Figma embed", SectionHeading: "Heading", RichText: "Text" };
/** What to do about a slot that is still empty, by the field the schema named. */
const EMPTY: [RegExp, string][] = [
  [/^image\.src /, "no picture yet. Click it and choose a file."],
  [/^before\.src /, "the before picture is missing. Choose it in Settings."],
  [/^after\.src /, "the after picture is missing. Choose it in Settings."],
  [/^(vimeoUrl|videoId|poster\.src) /, "no Vimeo link yet. Paste one in Settings."],
  [/^url /, "no Figma link yet. Paste one in Settings."],
  [/^title /, "the heading has no words yet."],
];

type Slots = { cover?: { src?: unknown }; image?: { src?: unknown }; before?: { src?: unknown }; after?: { src?: unknown }; vimeoUrl?: unknown; url?: unknown; title?: unknown };

/** Whether the field a problem names is simply not filled in yet, rather than filled in wrong. */
function unfilled(field: string, props: Slots | undefined): boolean {
  const value = /^(image|before|after)\.src /.test(field)
    ? props?.[field.slice(0, field.indexOf(".")) as "image" | "before" | "after"]?.src
    : /^(vimeoUrl|videoId|poster\.src) /.test(field)
      ? props?.vimeoUrl
      : props?.[field.slice(0, field.indexOf(" ")) as "url" | "title"];
  return typeof value !== "string" || value.trim() === "";
}

/** The slot a field belongs to: a video's link, id and poster are one thing to fill. */
function slotOf(field: string): string {
  if (/^(vimeoUrl|videoId|poster)\b/.test(field)) return "video";
  if (/href is an empty link$/.test(field)) return "link";
  if (field.startsWith("/media/")) return field.slice(0, field.indexOf(" "));
  return /^[\w]+/.exec(field)?.[0] ?? field;
}

/**
 * The problem lines in the editor's own words: a block by its name in the picker and its place on the page, never its
 * id, and an empty slot as what to fill, not as the rule its emptiness broke. A line that names no known part stays as
 * it is. One step per thing to do: a video with no link broke three rules, and says so once. The header's two come
 * first, then the page from the top.
 */
export function toSteps(problems: string[], doc: unknown, local: boolean): Step[] {
  const draft = (doc ?? {}) as { root?: { props?: Slots }; content?: { props?: Slots & { id?: string } }[] };
  const steps = problems.map((line, n): Step & { order: number } => {
    if (/^root\.props\.title /.test(line)) return { key: "title", block: "title", where: "Title", fix: "the study needs a title.", local, order: -2 };
    if (/^root\.props\.cover\.src /.test(line) && !draft.root?.props?.cover?.src) return { key: "cover", block: "cover", where: "Cover", fix: "no picture yet. Click it and choose a file.", local, order: -1 };
    const root = /^root: (.*)$/.exec(line);
    // The header or the study's settings (a share picture): the walk goes to the header.
    if (root) return { key: `cover|${slotOf(root[1])}`, block: "cover", where: "", fix: line, local, order: -1 };
    const at = /^content\[(\d+)\] (\w+) (\S+): (.*)$/.exec(line);
    if (!at) return { key: line, block: null, where: "", fix: line, local, order: 1e6 + n };
    const [, index, type, id, field] = at;
    const block = draft.content?.[Number(index)];
    const where = `${NAMES[type] ?? type} (block ${Number(index) + 1})`;
    const step = { key: `${id}|${slotOf(field)}`, block: id, where, local, order: Number(index) };
    if (/href is an empty link$/.test(field)) return { ...step, fix: "a link has no address yet." };
    const fix = EMPTY.find(([pattern]) => pattern.test(field))?.[1];
    return { ...step, fix: fix && unfilled(field, block?.props) ? fix : field.replace(/^vimeoUrl: /, "") };
  });
  const seen = new Set<string>();
  return steps
    .filter(({ key }) => !seen.has(key) && !!seen.add(key))
    .sort((a, b) => a.order - b.order)
    .map(({ order, ...step }) => (void order, step));
}

/** A step as one line, as the list and the server's plain answer give it. */
export const lineOf = (step: Step): string => (step.where ? `${step.where}: ${step.fix}` : step.fix);
export const linesOf = (steps: Step[]): string[] => [...new Set(steps.map(lineOf))];

/** The old shape: lines from raw problems. */
export const inPlainWords = (problems: string[], doc: unknown): string[] => linesOf(toSteps(problems, doc, true));

/**
 * What the schema still asks before Publish, as the editor holds the page now (fromEditorData's doc). Runs in the
 * browser after each edit, so the walk can tick a step off as it's fixed; the server checks everything again on Publish.
 */
export function stillNeeded(doc: unknown): Step[] {
  try {
    parseCaseStudy(doc, { mode: "publish", source: "@" });
    return [];
  } catch (error) {
    if (!(error instanceof ContentError)) return [];
    return toSteps(error.message.split("\n").map((line) => line.replace(/^@:? /, "")), doc, true);
  }
}
