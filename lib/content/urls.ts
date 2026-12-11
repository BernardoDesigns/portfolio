/**
 * The URL rules, zod-free, so the editor's client code can check a link as it's typed without loading the schema.
 * The schema builds its refinements on these.
 */

/** The only schemes a URL in content may use. */
export const SAFE_URL_PROTOCOLS = ["http:", "https:", "mailto:"] as const;

/** The scheme of an absolute URL, parsed the way a browser does ("JavaScript:" and "java\tscript:" both read as "javascript:"), or undefined for a bare string. */
export function protocolOf(value: string): string | undefined {
  return URL.canParse(value) ? new URL(value).protocol : undefined;
}

export function isSafeUrl(value: string): boolean {
  return (SAFE_URL_PROTOCOLS as readonly string[]).includes(protocolOf(value) ?? "");
}

/** A path on this site. Resolved the way a browser would, so "//host", "/\host" and "/\t/host" (other sites) aren't. */
const SITE = "https://site.invalid";
export const isSitePath = (src: string) => src.startsWith("/") && URL.canParse(src, SITE) && new URL(src, SITE).origin === SITE;

/** Where a link in text may point: http(s), mailto, or a path on this site. */
export const isSafeHref = (href: string) => isSafeUrl(href) || isSitePath(href);
