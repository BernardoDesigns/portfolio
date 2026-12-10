import { lookupVimeo } from "../media/vimeo";
import { ContentError, parseCaseStudy, type CaseStudy, type DraftDoc } from "./schema";

export type PublishCheck = { ok: true; doc: CaseStudy } | { ok: false; problems: string[] };

/**
 * The publish bar, stricter than a save: the full schema (alt text on every image, a title, no empty links, every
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
    return { ok: false, problems: error.message.split("\n").map((line) => line.replace(/^@:? /, "")) };
  }
  const lists = [["content", doc.content] as const, ...Object.entries(doc.zones).map(([zone, list]) => [`zones.${zone}`, list] as const)];
  const videos = lists.flatMap(([at, list]) =>
    list.flatMap((b, i) => (b.type === "Video" ? [{ where: `${at}[${i}] Video ${b.props.id}`, link: b.props.vimeoUrl }] : [])),
  );
  const answers = await Promise.all(videos.map(({ link }) => lookupVimeo(link)));
  const problems = answers.flatMap((answer, i) => (answer.ok ? [] : [`${videos[i].where}: vimeoUrl: ${answer.error}`]));
  return problems.length ? { ok: false, problems } : { ok: true, doc };
}
