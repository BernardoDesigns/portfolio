/** The cap on a file sent through our own route, which only local dev and the e2e fake use: on Vercel the browser sends
 *  the original straight to Blob instead. Decimal MB, as Finder and Explorer show file sizes. Shared with the editor. */
export const MAX_UPLOAD_BYTES = 8_000_000;
/** The cap on an original sent straight to Blob: far past any Figma export or retina screenshot. */
export const MAX_ORIGINAL_BYTES = 100_000_000;
export const tooBigMessage = (bytes: number, cap = MAX_UPLOAD_BYTES) =>
  `That file is ${(bytes / 1e6).toFixed(1)} MB. Images can be up to ${cap / 1e6} MB.`;

/** What an original may be, by its type, with the extension its path takes. The bytes are checked again on the server. */
export const ORIGINAL_TYPES: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/avif": "avif", "image/gif": "gif" };

/**
 * Where an original waits in the private store: originals/<slug>/<uuid>.<ext>. Kept after it's optimized, so a later
 * encoder can start again from the full file. Never published, never read by a public page.
 */
export const isOriginalPath = (slug: string, pathname: string) =>
  /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) &&
  new RegExp(`^originals/${slug}/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\\.(jpg|png|webp|avif|gif)$`).test(pathname);
