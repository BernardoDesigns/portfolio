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

/** A link to a Figma prototype, file, board or deck. */
export const isFigmaLink = (link: string) => parts(link) !== undefined;

/**
 * The address the frame loads: Figma's embed of the link, fitted inside the frame whatever its size (`scaling=contain`),
 * so a resized block scales the prototype and never clips it. Figma's own footer, zoom controls and hotspot hints are off.
 * Undefined for anything that isn't a Figma link.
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
