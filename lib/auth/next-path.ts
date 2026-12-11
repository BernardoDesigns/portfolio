/** /edit, or a path under it made of plain slug words: no host, no `//`, no `..`, no query. */
const UNDER_EDIT = /^\/edit(\/[a-z0-9-]+)*$/;

/**
 * Where sign-in may send someone. Anything that isn't a path under /edit, or is the sign-in page itself, is /edit,
 * so a crafted link can't bounce a fresh session to another site. The page and the action both check.
 */
export function safeNext(raw: unknown): string {
  return typeof raw === "string" && UNDER_EDIT.test(raw) && raw !== "/edit/sign-in" ? raw : "/edit";
}

/** The case study a path under /edit opens, if it opens one. */
export function slugOf(next: string): string | undefined {
  return /^\/edit\/work\/([a-z0-9-]+)$/.exec(next)?.[1];
}
