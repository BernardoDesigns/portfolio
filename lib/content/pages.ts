/**
 * Any other page an Embed block frames as it is, zod-free like figma.ts and widgets.ts, so the editor can check a link
 * as it's typed (Bernardo, Dec 24, 2026: "widgets, iframes and figma links cover pretty much anything I would want in
 * there"). It comes third: a trusted widget (widgets.ts) is framed bare and sized by its own messages, a Figma link
 * (figma.ts) through Figma's embed, and every other https page in the block's box, in the same locked frame as Figma
 * (components/blocks/EmbedFrame.tsx): it can run and open a new tab, and can never take over this one. Only the address
 * is kept. Pasted HTML never is.
 */

const FIGMA = /(^|\.)figma\.(com|site)$/;

function page(link: string): URL | undefined {
  if (/\s/.test(link) || !URL.canParse(link)) return undefined;
  const url = new URL(link);
  // https only, on its default port, with no sign-in in the address, and a real name with a dot in it (no localhost).
  if (url.protocol !== "https:" || url.username || url.password || url.port || !url.hostname.includes(".")) return undefined;
  // Figma's own addresses are figma.ts's to judge: what it turns away (a file Figma won't frame) is not framed here either.
  if (FIGMA.test(url.hostname)) return undefined;
  return url;
}

/** The address the frame loads for a stored link, or undefined when the link is no page this block frames. */
export const pageSrc = (link: string) => page(link)?.href;

export const isPageLink = (link: string) => page(link) !== undefined;

/**
 * How tall, in px, a page's box stands on a wide desktop: its columns of the 1280px content frame over its shape. On a
 * phone the same shape is a short strip, and the page inside, which lays itself out for the width it is given, is cut
 * off (Bernardo, Dec 30, 2026, a demo of his cut after its first rows: "we need the height to match the desktop
 * height"). So there the box keeps this height (app/globals.css stops it at 85% of the screen). Figma needs none of
 * it: it fits the whole prototype inside any box.
 */
export const pageTall = (aspect: number, span = 12) => Math.round((1280 * Math.min(Math.max(span, 1), 12)) / 12 / aspect);

/** What the frame is called when the block has no title: the site's name. */
export const pageName = (link: string) => page(link)?.hostname ?? "";

/** What was typed, as a page's link: "example.com/demo" means its https address. Undefined when it is no page. */
export function pageLinkFrom(typed: string): string | undefined {
  const text = typed.trim();
  const link = /^[a-z][a-z0-9+.-]*:/i.test(text) ? text : `https://${text}`;
  return isPageLink(link) ? link : undefined;
}
