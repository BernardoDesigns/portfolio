import type { MetadataRoute } from "next";
import { connection } from "next/server";
import { listPublicCaseStudies, lockedCardSlugs } from "@/lib/content/repo";
import { sitemapOf } from "@/lib/content/seo";
import { getLockedStore } from "@/lib/stores";

/** How long the private store gets to answer both of the sitemap's questions. */
const STORE_WAIT_MS = 3000;

/**
 * What the private store says right now, asked once: whether the photography page is hidden, and every slug it holds
 * as locked. Both questions go side by side under one wait. Undefined when either fails or the answer is late.
 */
async function storeSays(): Promise<{ photosClosed: boolean; locked: string[] } | undefined> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const late = new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new Error(`no answer in ${STORE_WAIT_MS} ms`)), STORE_WAIT_MS);
    });
    const store = getLockedStore();
    const [photosClosed, locked] = await Promise.race([Promise.all([store.photosClosed(), store.list()]), late]);
    return { photosClosed, locked };
  } catch (error) {
    console.error(`sitemap: the private store didn't say what is locked, so only home and the work list are named: ${error instanceof Error ? error.message : String(error)}`);
    return undefined;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * /sitemap.xml, made on each request: a study is locked and the photography page hidden from the private store, with
 * no build, so a sitemap made ahead would go on naming them. The studies are this build's public ones, less every slug
 * site.json lists as locked and every slug the store holds as locked. The store's list is what covers the minutes
 * between a lock and its build, and a private copy that outlived an unlock (docs/specs/seo.md, gap 5).
 *
 * It fails closed. With no answer from the store any study may be locked and photography may be hidden, so the
 * sitemap names home and the work list alone: a page left out for a while costs nothing, and a locked one named is
 * what must never happen. While the whole site is locked the proxy answers this address with Under construction, as
 * it does every public one.
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  // The request first: the store's read looks at the clock, and that fails on Vercel in a page or file being built
  // ahead (lib/lock/visitor.ts).
  await connection();
  const said = await storeSays();
  if (!said) return sitemapOf([], [], false);
  return sitemapOf(listPublicCaseStudies(), [...lockedCardSlugs(), ...said.locked], !said.photosClosed);
}
