import type { MetadataRoute } from "next";
import { connection } from "next/server";
import { listPublicCaseStudies, lockedCardSlugs } from "@/lib/content/repo";
import { sitemapOf } from "@/lib/content/seo";
import { getLockedStore } from "@/lib/stores";

/** How long the private store gets to say whether the photography page is hidden. */
const STORE_WAIT_MS = 3000;

/**
 * Whether the photography page shows to everyone right now. A store that fails or doesn't answer in time says no: a
 * page left out of the sitemap for a while costs nothing, and a hidden one named in it is what must never happen.
 */
async function photographyShows(): Promise<boolean> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const late = new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new Error(`no answer in ${STORE_WAIT_MS} ms`)), STORE_WAIT_MS);
    });
    return !(await Promise.race([getLockedStore().photosClosed(), late]));
  } catch (error) {
    console.error(`sitemap: can't tell whether photography is hidden, so it is left out: ${error instanceof Error ? error.message : String(error)}`);
    return false;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * /sitemap.xml, made on each request: the photography page is hidden and shown from the private store with no build,
 * so a sitemap made ahead would go on naming it. The studies come from this build's own files and site.json; the store
 * is not asked about each one (docs/specs/seo.md, gap 5). While the whole site is locked the proxy answers this
 * address with Under construction, as it does every public one.
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  // The request first: the store's read looks at the clock, and that fails on Vercel in a page or file being built
  // ahead (lib/lock/visitor.ts).
  await connection();
  return sitemapOf(listPublicCaseStudies(), lockedCardSlugs(), await photographyShows());
}
