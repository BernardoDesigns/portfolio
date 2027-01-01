import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PasswordPage } from "@/components/case/PasswordPage";
import { ASK_PASSWORD, HiddenPage } from "@/components/oopsie/HiddenPage";
import { PhotographyPage } from "@/components/PhotographyPage";
import { pageHref, pageOf, pagesOf } from "@/lib/content/photo-roll";
import { addressOf, photographyDescription } from "@/lib/content/seo";
import { getSiteSettings } from "@/lib/content/site";
import { getFlickrPhotos, PHOTOSTREAM } from "@/lib/flickr/photos";
import { openLocked } from "@/lib/lock/actions";
import { markedPage } from "@/lib/lock/mark";
import { mayOpenLocked, siteClosedNow } from "@/lib/lock/visitor";

/**
 * The page behind the password reads the visitor's cookies with no boundary around it, so it is sent whole and the
 * password form is there without JavaScript. That address has no static shell, which this allows.
 */
export const instant = false;

const roll = () => getSiteSettings().photography?.photos ?? [];
const numbered = (named: string) => (/^[1-9]\d{0,3}$/.test(named) ? Number(named) : 0);

/** Every page of the roll after the first. Page 2 is always named, so the build has one to check even while the roll is one page long: it is not found then. */
export function generateStaticParams() {
  return Array.from({ length: Math.max(1, pagesOf(roll().length) - 1) }, (_, at) => ({ page: String(at + 2) }));
}

export async function generateMetadata({ params }: { params: Promise<{ page: string }> }): Promise<Metadata> {
  const { page } = await params;
  // Behind the password: never indexed, and the gate says no more than the address does.
  if (markedPage(page) !== undefined) return { title: "Photography", robots: { index: false, follow: false } };
  const at = numbered(page);
  // A page past the roll's end is not found: it gets no address and no description of its own.
  if (at < 2 || at > pagesOf(roll().length)) return { title: `Photography, page ${page}` };
  return { title: `Photography, page ${page}`, description: photographyDescription(undefined, at), alternates: { canonical: addressOf(pageHref(at)) } };
}

/** A later page of the photography page's own photos, at an address of its own (/photography/2), so Back works and a page can be linked. */
export default async function PhotographyLater({ params, searchParams }: { params: Promise<{ page: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { page: named } = await params;
  const marked = markedPage(named);
  if (marked !== undefined) return <Locked page={numbered(marked)} searchParams={searchParams} />;
  const page = numbered(named);
  // The first page is /photography itself, and a page past the end is no page.
  if (page < 2) notFound();
  return <Roll page={page} />;
}

/** One page of the roll, or nothing found past its end. */
function Roll({ page, closed = false }: { page: number; closed?: boolean }) {
  const photos = roll();
  if (page > pagesOf(photos.length)) notFound();
  const { photos: _, ...words } = getSiteSettings().photography ?? {};
  return <PhotographyPage {...words} closed={closed} roll={{ photos: pageOf(photos, page), page, pages: pagesOf(photos.length) }} />;
}

/**
 * The photography page while it is locked, sent here by the proxy (lib/lock/mark): any page of the roll, the first
 * included. The visitor is checked before a photo is named: without the password's cookie or an editor session, all
 * that renders is the password page (Bernardo, Dec 27, 2026: "send someone a link to the photography page and give
 * them the password").
 */
async function Locked({ page, searchParams }: { page: number; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  if (!page) notFound();
  // Through the whole site's lock the page keeps only the camera, the envelope and the switch (Bernardo, Dec 28, 2026).
  const closed = await siteClosedNow();
  if (!(await mayOpenLocked())) {
    // First the page that says it is hidden; its link asks this same address for the password dialog.
    const asked = await searchParams;
    if (!(ASK_PASSWORD in asked) && !("wrong" in asked)) return <HiddenPage closed={closed} />;
    return <PasswordPage slug="" photos={page} wrong={"wrong" in asked} action={openLocked} />;
  }
  if (page > 1 || roll().length) return <Roll page={page} closed={closed} />;
  // No photos of its own yet: the first page still shows the Flickr photostream.
  const { photos: _, ...words } = getSiteSettings().photography ?? {};
  return <PhotographyPage {...words} closed={closed} photos={await getFlickrPhotos()} more={PHOTOSTREAM} />;
}
