/**
 * Trusted widgets, zod-free like figma.ts, so the editor can check a link as it's typed. A widget is a small app of
 * Bernardo's own, served from another site, that an Embed block runs on the page's own ground. The list is short and
 * lives here, in code: one address per widget, matched whole. Any other page is framed in a box, as a page (pages.ts), and no pasted HTML ever is.
 *
 * A widget is locked tighter than Figma (sandbox "allow-scripts" and nothing else), so its frame has no origin of its
 * own: the page can't tell its messages by where they say they come from, only by the window that sent them.
 */

export type WidgetTheme = "light" | "dark";

export type Widget = {
  /** What a screen reader calls the frame when the block has no title, and what the link says when it can't load. */
  name: string;
  /** Where it is served. The one place its address is written: a move to another domain changes this line. */
  origin: string;
  /** Where it was served before. A block saved with one of these still runs the widget, framed from `origin`. */
  was?: readonly string[];
  path: string;
  /** What every message to and from it starts with. */
  channel: string;
};

const WIDGETS: readonly Widget[] = [
  { name: "Ask the map", origin: "https://ask-the-map.bernardodesigns.com", was: ["https://ask-the-map-theta.vercel.app"], path: "/map/embed", channel: "ask-the-map" },
];

const originsOf = (widget: Widget) => [widget.origin, ...(widget.was ?? [])];

/**
 * The widget a link names, or undefined. The link is that widget's address and nothing more: https, a listed host on
 * its default port, the listed path, no sign-in, no query, no fragment. A look-alike host, a longer path and http all fail.
 */
export function widgetOf(link: string): Widget | undefined {
  if (!URL.canParse(link)) return undefined;
  const url = new URL(link);
  if (url.protocol !== "https:" || url.username || url.password || url.search || url.hash || link.includes("?") || link.includes("#")) return undefined;
  return WIDGETS.find((widget) => originsOf(widget).includes(url.origin) && url.pathname === widget.path);
}

export const isWidgetLink = (link: string) => widgetOf(link) !== undefined;

/** What the editor calls the widgets when it says what an Embed block runs. */
export const WIDGET_NAMES: readonly string[] = WIDGETS.map((widget) => widget.name);

/**
 * The widget's address for what was typed in the editor, or undefined. Kinder than widgetOf, because a link copied from
 * the browser is rarely the embed address itself (Bernardo, Dec 24, 2026: he pasted "the vercel link of the current
 * widget and it didn't take"): any page on a widget's own host means that widget, with or without https:// in front,
 * whatever its path, query or fragment. A look-alike host, another port and a sign-in still fail. Nothing typed is ever
 * framed: what comes back is the listed address, and only that is saved, so the schema's whole match still holds.
 */
export function widgetLinkFrom(typed: string): string | undefined {
  const text = typed.trim();
  if (text === "" || /\s/.test(text)) return undefined;
  const link = /^https?:\/\//i.test(text) ? text : `https://${text}`;
  if (!URL.canParse(link)) return undefined;
  const url = new URL(link);
  if (url.username || url.password || url.port) return undefined;
  const widget = WIDGETS.find((listed) => originsOf(listed).some((origin) => url.hostname === new URL(origin).hostname));
  return widget ? widgetHref(widget) : undefined;
}

/**
 * The address the frame loads, made from the list and never from what was typed. The page's theme rides in it, so the
 * widget is drawn right before the first message lands.
 */
export const widgetSrc = (widget: Widget, theme: WidgetTheme) => `${widget.origin}${widget.path}?theme=${theme}`;

/** The widget's own address, for the plain link the page shows when the frame can't load. */
export const widgetHref = (widget: Widget) => `${widget.origin}${widget.path}`;

/**
 * A frame's height in pixels. `hold` is kept until the widget says how tall it is, so the page doesn't jump from nothing;
 * after that the widget's own height is used, held between `min` and `max` so a wrong number can't hide the block or
 * push the rest of the page out of reach.
 */
export const WIDGET_HEIGHT = { min: 160, max: 4000, hold: 700 } as const;

export const widgetHeight = (px: number) => Math.min(WIDGET_HEIGHT.max, Math.max(WIDGET_HEIGHT.min, Math.ceil(px)));

/** What the page tells a widget: the theme, when the widget is ready and whenever the theme changes. */
export const themeMessage = (widget: Widget, theme: WidgetTheme) => ({ type: `${widget.channel}:theme`, theme });

export type WidgetMessage = { type: "ready" } | { type: "height"; height: number };

/**
 * What a widget told the page, or undefined for anything the page should ignore. A message counts only when it came from
 * the frame's own window (`frame`, its contentWindow) and is one of the two a widget sends: ready, or a height that is a
 * real number above zero. The origin isn't looked at: a frame without allow-same-origin reports it as "null", and so
 * would any other sandboxed frame.
 */
export function widgetMessage(widget: Widget, event: { source: unknown; data: unknown }, frame: unknown): WidgetMessage | undefined {
  if (!frame || event.source !== frame) return undefined;
  const data = event.data;
  if (typeof data !== "object" || data === null) return undefined;
  const { type, height } = data as { type?: unknown; height?: unknown };
  if (type === `${widget.channel}:ready`) return { type: "ready" };
  if (type === `${widget.channel}:height` && typeof height === "number" && Number.isFinite(height) && height > 0) return { type: "height", height: widgetHeight(height) };
  return undefined;
}
