import { isSlug } from "../stores/types";

/** Paths a study's slug must never shadow, under /work/ or /edit/work/, now or later. */
export const RESERVED = new Set(["new", "edit", "api", "media", "work", "sign-in", "preview", "settings", "history", "photography"]);

/**
 * The published samples the tests read: the editor never deletes or publishes over these files. Only these, so a
 * study that happens to start with "sample-" (or a sample's copy) is an ordinary one.
 */
const SAMPLES = new Set(["sample-clinic-scheduling", "sample-field-notes"]);
export const isProtected = (slug: string) => SAMPLES.has(slug);

/**
 * Whether the editor leaves a study out altogether. On live production the samples are: they can't be shown, published
 * over or deleted there, so a row for one only offers things that don't work. Local, CI and preview builds keep them,
 * since that is where the tests open them.
 */
export const offEditor = (slug: string, env: Record<string, string | undefined> = process.env) => env.VERCEL_ENV === "production" && SAMPLES.has(slug);

/**
 * Whether home's Publish all may send this study. Never a sample. The browser tests share one store and run side by
 * side, so there a press on home must not publish the draft another test is in the middle of: E2E_PUBLISH_ALL_ONLY
 * names the one slug prefix it may send. Ignored on Vercel, preview and production, like the tests' password.
 */
export function inPublishAll(slug: string, env: Record<string, string | undefined> = process.env): boolean {
  if (SAMPLES.has(slug)) return false;
  const only = env.VERCEL_ENV === "production" || env.VERCEL_ENV === "preview" ? undefined : env.E2E_PUBLISH_ALL_ONLY;
  return !only || slug.startsWith(only);
}

/** A title as a slug: lowercase ASCII words joined by hyphens, accents dropped, at most 60 characters. */
export function slugify(title: string): string {
  const words = title
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  const cut = words.slice(0, 60).replace(/-+$/, "");
  return isSlug(cut) ? cut : "case-study";
}

/** base, or base-2, base-3… : the first that isn't taken or reserved. */
export function uniqueSlug(base: string, taken: Iterable<string>): string {
  const used = new Set(taken);
  for (let n = 1; ; n++) {
    const slug = n === 1 ? base : `${base}-${n}`;
    if (!used.has(slug) && !RESERVED.has(slug) && !SAMPLES.has(slug)) return slug;
  }
}
