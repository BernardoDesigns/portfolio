import { mediaFamily } from "../media/names";
import { lookupVimeo } from "../media/vimeo";
import { linesOf, toSteps, type Step } from "./publish-steps";
import { ContentError, parseCaseStudy, type CaseStudy, type DraftDoc } from "./schema";

export { inPlainWords } from "./publish-steps";

/** The base names the doc references under /media/<slug>/ (its own uploads), sorted. */
function basesIn(slug: string, doc: CaseStudy): string[] {
  const src = new RegExp(`"/media/${slug}/([0-9a-f]{24}(?:-anim)?\\.(?:webp|png))"`, "g");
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

export type PublishCheck = { ok: true; doc: CaseStudy } | { ok: false; problems: string[]; steps: Step[] };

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
    const steps = toSteps(error.message.split("\n").map((line) => line.replace(/^@:? /, "")), raw, true);
    return { ok: false, problems: linesOf(steps), steps };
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
  if (!problems.length) return { ok: true, doc };
  // A link that no longer resolves and a picture from another study are checked here only: the editor can't see them
  // mend, so the walk leaves them for the next Publish.
  const steps = toSteps(problems, doc, false);
  return { ok: false, problems: linesOf(steps), steps };
}
