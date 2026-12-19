import { mediaFamily } from "../media/names";
import { lookupVimeo } from "../media/vimeo";
import { ContentError, parseCaseStudy, type CaseStudy, type DraftDoc } from "./schema";

/** The base names the doc references under /media/<slug>/ (its own uploads), sorted. */
function basesIn(slug: string, doc: CaseStudy): string[] {
  const src = new RegExp(`"/media/${slug}/([0-9a-f]{24}\\.(?:webp|png))"`, "g");
  return [...new Set([...JSON.stringify(doc).matchAll(src)].map((match) => match[1]))].sort();
}

/** Each base's width, from the { src, width } it sits in. A base found only elsewhere has none. */
function widthsIn(doc: CaseStudy): Map<string, number> {
  const widths = new Map<string, number>();
  const walk = (value: unknown): void => {
    if (Array.isArray(value)) return value.forEach(walk);
    if (!value || typeof value !== "object") return;
    const { src, width } = value as { src?: unknown; width?: unknown };
    if (typeof src === "string" && typeof width === "number") {
      const name = src.slice(src.lastIndexOf("/") + 1);
      widths.set(name, Math.max(widths.get(name) ?? 0, width));
    }
    Object.values(value).forEach(walk);
  };
  walk(doc);
  return widths;
}

/**
 * Media names the doc needs under /media/<slug>/: the files publish copies to public/media/<slug>/. That's each upload
 * the doc names, with its AVIF and smaller copies (lib/media/names).
 */
export function mediaIn(slug: string, doc: CaseStudy): string[] {
  const widths = widthsIn(doc);
  // Each base before its copies, so a missing upload is named by the file the editor knows.
  return [...new Set(basesIn(slug, doc).flatMap((name) => mediaFamily(name, widths.get(name) ?? 0)))];
}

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

/**
 * The problem lines in the editor's own words: a block by its name in the picker and its place on the page, never its
 * id, and an empty slot as what to fill, not as the rule its emptiness broke. A line that names no known part stays as
 * it is. One line per thing to do: a video with no link broke three rules, and says so once.
 */
export function inPlainWords(problems: string[], doc: unknown): string[] {
  const draft = (doc ?? {}) as { root?: { props?: Slots }; content?: { props?: Slots }[] };
  const lines = problems.map((line) => {
    if (/^root\.props\.title /.test(line)) return "Title: the study needs a title.";
    if (/^root\.props\.cover\.src /.test(line) && !draft.root?.props?.cover?.src) return "Cover: no picture yet. Click it and choose a file.";
    const at = /^content\[(\d+)\] (\w+) \S+: (.*)$/.exec(line);
    if (!at) return line;
    const [, index, type, field] = at;
    const block = draft.content?.[Number(index)];
    const who = `${NAMES[type] ?? type} (block ${Number(index) + 1})`;
    if (/href is an empty link$/.test(field)) return `${who}: a link has no address yet.`;
    const fix = EMPTY.find(([pattern]) => pattern.test(field))?.[1];
    return fix && unfilled(field, block?.props) ? `${who}: ${fix}` : `${who}: ${field.replace(/^vimeoUrl: /, "")}`;
  });
  return [...new Set(lines)];
}

export type PublishCheck = { ok: true; doc: CaseStudy } | { ok: false; problems: string[] };

/**
 * The publish bar, stricter than a save: the full schema (a title, no empty links, every
 * media slot filled), then every Vimeo video must still resolve. One line per problem, each naming its block.
 * The doc that passes is the one to commit, without the draft's baseSha.
 */
export async function checkForPublish(draft: DraftDoc): Promise<PublishCheck> {
  const raw: Partial<DraftDoc> = { ...draft };
  delete raw.baseSha;
  let doc: CaseStudy;
  try {
    doc = parseCaseStudy(raw, { mode: "publish", source: "@" });
  } catch (error) {
    if (!(error instanceof ContentError)) throw error;
    return { ok: false, problems: inPlainWords(error.message.split("\n").map((line) => line.replace(/^@:? /, "")), raw) };
  }
  const lists = [["content", doc.content] as const, ...Object.entries(doc.zones).map(([zone, list]) => [`zones.${zone}`, list] as const)];
  const videos = lists.flatMap(([at, list]) =>
    list.flatMap((b, i) => (b.type === "Video" ? [{ where: `${at}[${i}] Video ${b.props.id}`, link: b.props.vimeoUrl }] : [])),
  );
  const answers = await Promise.all(videos.map(({ link }) => lookupVimeo(link)));
  const problems = answers.flatMap((answer, i) => (answer.ok ? [] : [`${videos[i].where}: vimeoUrl: ${answer.error}`]));
  // Only this study's own uploads get copied, so any other /media/ path would go live pointing at nothing public.
  const ours = new Set(basesIn(doc.slug, doc).map((name) => `/media/${doc.slug}/${name}`));
  const parts = [["root", doc.root] as const, ...lists.flatMap(([at, list]) => list.map((b, i) => [`${at}[${i}] ${b.type} ${b.props.id}`, b] as const))];
  for (const [where, part] of parts) {
    for (const [, src] of JSON.stringify(part).matchAll(/"(\/media\/[^"]*)"/g)) {
      if (!ours.has(src)) problems.push(`${where}: ${src} isn't an image uploaded to this case study. Upload it here again.`);
    }
  }
  return problems.length ? { ok: false, problems: inPlainWords([...new Set(problems)], doc) } : { ok: true, doc };
}
