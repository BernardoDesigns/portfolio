import { plainText } from "./card";
import type { CaseStudy } from "./schema";

/**
 * What a search engine is told about the site (Bernardo, Jan 1, 2027: "Yes let's do SEO today"). docs/specs/seo.md.
 * Nothing here reads a file, the clock or the request: the pages, app/robots.ts and app/sitemap.ts hand it what they
 * read, so every rule can be tried on a copy of a sample.
 */

/** The one address the site is known by. It also answers at its vercel.app address, and a canonical says which counts. */
export const SITE_URL = "https://bernardodesigns.com";
/** Tells Google Search Console that the site is Bernardo's. Public by nature, and it stays: without it the site stops being verified. */
export const GOOGLE_VERIFICATION = "DCEzOBo-pxKo8oc15FfhFBMPrvJ-QdstRYxddvCeW1s";
export const OWNER = "Bernardo Garcia";
export const JOB_TITLE = "Principal Product Designer";

/** Home's title in the browser tab and a search result. */
export const HOME_TITLE = `${OWNER}, ${JOB_TITLE}`;
/** How every other public page's title ends. */
export const TITLE_TEMPLATE = `%s | ${OWNER}`;

/** The words a link preview and a search result show under the name: the first sentence of home's own, as he wrote it. */
export const DESCRIPTION = "I’m a principal product designer shaping concepts into code using the latest technologies.";
export const WORK_DESCRIPTION = "Case studies by Bernardo Garcia, a principal product designer working across AI products, design systems and code.";

/** A search result shows about this many characters of a description before it cuts them itself. */
export const DESCRIPTION_MAX = 160;

/** A page's whole address on the domain. Home's has no slash after it, as Next writes a canonical. */
export const addressOf = (path: string) => (path === "/" ? SITE_URL : `${SITE_URL}${path}`);

/** The photography page's description: its own sentence after the fixed one when site.json has one, and a later page's number. */
export function photographyDescription(sentence?: string, page = 1): string {
  if (page > 1) return `Photographs by ${OWNER}, page ${page}.`;
  const own = sentence?.trim();
  return `Photographs by ${OWNER}.${own ? ` ${own}` : ""}`;
}

/** Where a sentence ends: its stop, any closing quote or bracket after it, then a space or the end of the words. */
const SENTENCE_END = /[.!?]+["'”’)\]]*(?=\s|$)/g;

/**
 * Plain words cut to fit a search result: whole sentences while they fit. When the first sentence alone is too long,
 * whole words and "…", so the cut never lands inside a word. Words that already fit come back as they are.
 */
export function cutToFit(words: string, most = DESCRIPTION_MAX): string {
  const text = words.replace(/\s+/g, " ").trim();
  if (text.length <= most) return text;
  let end = 0;
  for (const stop of text.matchAll(SENTENCE_END)) {
    const at = stop.index + stop[0].length;
    if (at > most) break;
    end = at;
  }
  if (end > 0) return text.slice(0, end);
  // Room is kept for the "…". A word that runs past the cut goes whole; one word longer than the room is cut itself.
  const room = text.slice(0, most - 1);
  const whole = /\s/.test(text[most - 1]) ? room : room.replace(/\s+\S*$/, "");
  return `${(whole || room).replace(/[\s,;:([-]+$/, "")}…`;
}

/**
 * A study's description for a search result: the one he stored for it, or else its summary's words cut to fit.
 * Undefined when it has no words at all: the page then has no description of its own.
 */
export function describeStudy({ seo, summary }: Pick<CaseStudy["root"]["props"], "seo" | "summary">): string | undefined {
  return seo.description.trim() || cutToFit(plainText(summary)) || undefined;
}

const WEBSITE_ID = `${SITE_URL}/#website`;
const PERSON_ID = `${SITE_URL}/#person`;

type Thing = Record<string, unknown>;

/**
 * Home, as structured data: the site, and a profile page about him. `sameAs` is his other profiles, handed in by the
 * page so each address keeps its one home (site-config, lib/flickr/photos). No image: there is no portrait on the site.
 */
export function homeGraph(sameAs: readonly string[]): Thing[] {
  return [
    { "@type": "WebSite", "@id": WEBSITE_ID, name: OWNER, alternateName: ["Bernardo Designs", "bernardodesigns.com"], url: SITE_URL },
    {
      "@type": "ProfilePage",
      mainEntity: { "@type": "Person", "@id": PERSON_ID, name: OWNER, jobTitle: JOB_TITLE, url: SITE_URL, description: DESCRIPTION, sameAs: [...sameAs] },
    },
  ];
}

/**
 * A public study, as structured data: the article, by him and part of the site, and the way down to it from home. The
 * headline is the study's own, not its search title. Only ever called for a study the public lists show.
 */
export function studyGraph({ slug, updatedAt, root: { props } }: CaseStudy): Thing[] {
  const url = addressOf(`/work/${slug}`);
  const description = describeStudy(props);
  const crumbs = [
    ["Home", SITE_URL],
    ["Work", addressOf("/work")],
    [props.title, url],
  ];
  return [
    {
      "@type": "Article",
      headline: props.title,
      ...(description ? { description } : {}),
      url,
      dateModified: updatedAt,
      ...(props.labels?.length ? { keywords: [...props.labels] } : {}),
      author: { "@type": "Person", "@id": PERSON_ID, name: OWNER, url: SITE_URL },
      isPartOf: { "@id": WEBSITE_ID },
    },
    {
      "@type": "BreadcrumbList",
      itemListElement: crumbs.map(([name, item], at) => ({ "@type": "ListItem", position: at + 1, name, item })),
    },
  ];
}

/**
 * A graph as the text of its script. Every "<" is written as its escape: a title holding "</script>" would otherwise
 * close the script and put the rest of its words on the page as markup. A reader of JSON gets the same words back.
 */
export function jsonLdText(graph: readonly Thing[]): string {
  return JSON.stringify({ "@context": "https://schema.org", "@graph": graph }).replace(/</g, "\\u003c");
}

/** One line of the sitemap. No priority and no change frequency: Google reads neither. */
export type SitemapEntry = { url: string; lastModified?: string };

/**
 * The sitemap: home, the work list, each public study that is not `locked`, and the photography page while it shows.
 * `locked` is every slug site.json lists as locked and every slug the private store holds (app/sitemap.ts). Handed no
 * studies and no photography, it is home and the work list alone. A hidden study is dropped here too, whatever list it
 * came in on: its link is for whoever has it, and is never told to a search engine.
 */
export function sitemapOf(studies: readonly CaseStudy[], locked: readonly string[], photography: boolean): SitemapEntry[] {
  const told = studies.filter((study) => !study.root.props.hidden && !locked.includes(study.slug));
  return [
    { url: SITE_URL },
    { url: addressOf("/work") },
    ...told.map((study) => ({ url: addressOf(`/work/${study.slug}`), lastModified: study.updatedAt })),
    ...(photography ? [{ url: addressOf("/photography") }] : []),
  ];
}
