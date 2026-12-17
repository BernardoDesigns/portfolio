/**
 * Figma links, zod-free like urls.ts, so the editor can check one as it's typed. An Embed block stores the share link
 * as pasted and the page frames Figma's own embed of it: no other host is framed, and no pasted HTML ever is.
 */

const KINDS = ["proto", "design", "board", "slides", "deck"] as const;
type Kind = (typeof KINDS)[number];
/** What a share link may carry over to the embed: where it opens, and nothing else. */
const KEPT = ["node-id", "starting-point-node-id", "page-id", "version-id"] as const;
const HOSTS = ["www.figma.com", "figma.com", "embed.figma.com"];
const KEY = /^[A-Za-z0-9]+$/;
/** A published Figma Make or Sites page: one name under figma.site, which Figma serves for framing anywhere. */
const PUBLISHED = /^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.figma\.site$/;

/** The address of a published Figma page, without its query or fragment. Undefined for anything else. */
function published(link: string): string | undefined {
  if (!URL.canParse(link)) return undefined;
  const url = new URL(link);
  if (url.protocol !== "https:" || !PUBLISHED.test(url.hostname) || url.username || url.password || url.port) return undefined;
  return `https://${url.hostname}${url.pathname}`;
}

function parts(link: string): { kind: Kind; rest: string[]; query: URLSearchParams } | undefined {
  if (!URL.canParse(link)) return undefined;
  const url = new URL(link);
  if (url.protocol !== "https:" || !HOSTS.includes(url.hostname) || url.username || url.password || url.port) return undefined;
  const [first, key, ...more] = url.pathname.split("/").filter(Boolean);
  // "file" is the old name of a design link.
  const kind = first === "file" ? "design" : (first as Kind);
  if (!KINDS.includes(kind) || !key || !KEY.test(key)) return undefined;
  return { kind, rest: [key, ...more.slice(0, 1)], query: url.searchParams };
}

/**
 * What was pasted, as a link: Figma's embed code gives up the address of its frame and nothing else, so the code itself
 * is never stored or printed. Anything that isn't embed code is returned as typed, trimmed.
 */
export function figmaLinkFrom(pasted: string): string {
  const src = /<iframe\b[^>]*?\bsrc\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i.exec(pasted);
  const found = src ? (src[1] ?? src[2] ?? src[3] ?? "") : pasted;
  return found.replaceAll("&amp;", "&").trim();
}

/** A Make file's own address, without its query: Figma won't run it inside another site, so the page links to it. */
function makeFile(link: string): string | undefined {
  if (!URL.canParse(link)) return undefined;
  const url = new URL(link);
  if (url.protocol !== "https:" || !HOSTS.includes(url.hostname) || url.username || url.password || url.port) return undefined;
  const [first, key, name] = url.pathname.split("/").filter(Boolean);
  if (first !== "make" || !key || !KEY.test(key)) return undefined;
  return `https://www.figma.com/make/${[key, ...(name ? [name] : [])].map(encodeURIComponent).join("/")}`;
}

/**
 * How a Make link shows: a poster card, never a frame at rest. "run" for a published page (figma.site), which the card
 * frames once its button is pressed; "open" for the Make file itself, which the card can only link to. Undefined for
 * every other link: those are framed as they always were.
 */
export function figmaCard(link: string): { card: "run" | "open"; src: string } | undefined {
  const run = published(link);
  if (run) return { card: "run", src: run };
  const open = makeFile(link);
  return open ? { card: "open", src: open } : undefined;
}

/** The Figma products whose file links can't show on a page at all until published, by the link's first path part. */
const UNFRAMED: Record<string, string> = { site: "Sites", buzz: "Buzz" };

/**
 * For a figma.com link to a product Figma won't let another site frame (a Sites file, say), that product's name, so the
 * editor can say why the link didn't take. Undefined for any other text.
 */
export function unframedFigmaProduct(link: string): string | undefined {
  if (!URL.canParse(link)) return undefined;
  const url = new URL(link);
  return HOSTS.includes(url.hostname) ? UNFRAMED[url.pathname.split("/").filter(Boolean)[0] ?? ""] : undefined;
}

/** A link to a Figma prototype, file, board or deck, to a Make file, or to a page published from Figma (figma.site). */
export const isFigmaLink = (link: string) => parts(link) !== undefined || figmaCard(link) !== undefined;

/**
 * The address the frame loads: Figma's embed of the link, fitted inside the frame whatever its size (`scaling=contain`),
 * so a resized block scales the prototype and never clips it. Figma's own footer, zoom controls and hotspot hints are off.
 * Undefined for anything that isn't such a link, a Make link included: figmaCard has that one's address.
 */
export function figmaEmbedSrc(link: string): string | undefined {
  const found = parts(link);
  if (!found) return undefined;
  const query = new URLSearchParams();
  for (const name of KEPT) {
    const value = found.query.get(name);
    if (value) query.set(name, value);
  }
  query.set("embed-host", "portfolio");
  query.set("footer", "false");
  query.set("viewport-controls", "false");
  if (found.kind === "proto") {
    query.set("scaling", "contain");
    query.set("content-scaling", "fixed");
    query.set("hotspot-hints", "false");
  }
  return `https://embed.figma.com/${found.kind}/${found.rest.map(encodeURIComponent).join("/")}?${query}`;
}
