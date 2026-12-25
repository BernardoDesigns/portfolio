import { labelsProblem } from "./labels";
import { ContentError, type CaseStudy } from "./schema";

/**
 * What the public repo holds of a locked study that is listed in the index (Bernardo, Dec 24, 2026): the six fields its
 * row and its preview show, its labels when it has any, and nothing else. The summary is its words alone. The body, the images, the cover, the tags
 * and the SEO fields stay in the private store. Kept as the `locked` list in content/site.json.
 */
export type LockedCard = { slug: string; title: string; client: string; role: string; year: number; summary: string; labels?: string[] };

const FIELDS = ["slug", "title", "client", "role", "year", "summary"] as const;
/** A study's labels ride along when it has any (Dec 25, 2026): its preview shows them, as a public study's does. */
const OPTIONAL = ["labels"] as const;
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

type Node = { text?: string; type?: string; content?: Node[] };

/** Rich text's words alone, on one line: marks (a link's address too) dropped, a line break or a new paragraph read as a space. */
export function plainText(doc: unknown): string {
  const words = (node: Node): string =>
    node.type === "hardBreak" ? " " : (node.text ?? (node.content ?? []).map(words).join("") + (node.type === "paragraph" ? " " : ""));
  return words((doc ?? {}) as Node).replace(/\s+/g, " ").trim();
}

/**
 * A study's card. Built field by field from the six that may be public, so nothing else of the study can ride along,
 * whatever the doc holds.
 */
export function cardOf({ slug, root: { props } }: CaseStudy): LockedCard {
  return { slug, title: props.title, client: props.client, role: props.role, year: props.year, summary: plainText(props.summary), ...(props.labels?.length ? { labels: [...props.labels] } : {}) };
}

/** A stored card, checked: the six fields and at most its labels, each of its own kind. Anything more, or anything else, throws. */
export function parseCard(raw: unknown, source = "site.json locked"): LockedCard {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) throw new ContentError(`${source}: must be a card`);
  const card = raw as Record<string, unknown>;
  const extra = Object.keys(card).find((key) => !([...FIELDS, ...OPTIONAL] as readonly string[]).includes(key));
  if (extra) throw new ContentError(`${source} ${extra}: a locked study's card holds only ${FIELDS.join(", ")}`);
  const { slug, title, client, role, year, summary, labels } = card;
  if (typeof slug !== "string" || !SLUG.test(slug)) throw new ContentError(`${source} slug: must be a slug`);
  for (const [field, value] of [["title", title], ["client", client], ["role", role], ["summary", summary]] as const) {
    if (typeof value !== "string") throw new ContentError(`${source} ${slug} ${field}: must be text`);
  }
  if (!Number.isInteger(year)) throw new ContentError(`${source} ${slug} year: must be a whole number`);
  if (labels !== undefined && !(Array.isArray(labels) && labels.length > 0 && labels.every((label) => typeof label === "string" && label !== "" && !/[\r\n]/.test(label)) && !labelsProblem(labels))) {
    throw new ContentError(`${source} ${slug} labels: must be a short list of labels`);
  }
  return { slug, title: title as string, client: client as string, role: role as string, year: year as number, summary: summary as string, ...(labels ? { labels: labels as string[] } : {}) };
}

/** The cards in site.json's text, checked, one per slug. A missing file, or one with no list, has none. */
export function cardsIn(text: string | null): LockedCard[] {
  const locked = text === null ? undefined : (JSON.parse(text) as { locked?: unknown }).locked;
  if (locked === undefined) return [];
  if (!Array.isArray(locked)) throw new ContentError("site.json locked: must be a list of cards");
  const cards = new Map(locked.map((raw) => parseCard(raw)).map((card) => [card.slug, card]));
  return [...cards.values()];
}

/** One row of the public index, whichever kind: a study in the repo, or a locked study's card. */
export type IndexItem = LockedCard & { tags: string[]; locked: boolean };

/** A public study as its index row needs it. Its tags pick the rows that end a case study, and are never shown. */
export const itemOf = (study: CaseStudy): IndexItem => ({ ...cardOf(study), tags: study.root.props.tags ?? [], locked: false });

/** A locked study's card as an index row. It has no tags: those stay private with the rest. */
export const lockedItem = (card: LockedCard): IndexItem => ({ ...card, tags: [], locked: true });
