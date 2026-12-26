import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PhotographyPage } from "@/components/PhotographyPage";
import { pageOf, pagesOf } from "@/lib/content/photo-roll";
import { getSiteSettings } from "@/lib/content/site";

const roll = () => getSiteSettings().photography?.photos ?? [];

/** Every page of the roll after the first. Page 2 is always named, so the build has one to check even while the roll is one page long: it is not found then. */
export function generateStaticParams() {
  return Array.from({ length: Math.max(1, pagesOf(roll().length) - 1) }, (_, at) => ({ page: String(at + 2) }));
}

export async function generateMetadata({ params }: { params: Promise<{ page: string }> }): Promise<Metadata> {
  return { title: `Photography, page ${(await params).page}` };
}

/** A later page of the photography page's own photos, at an address of its own (/photography/2), so Back works and a page can be linked. */
export default async function PhotographyLater({ params }: { params: Promise<{ page: string }> }) {
  const { page: named } = await params;
  const page = /^[1-9]\d{0,3}$/.test(named) ? Number(named) : 0;
  const photos = roll();
  // The first page is /photography itself, and a page past the end is no page.
  if (page < 2 || page > pagesOf(photos.length)) notFound();
  const { photos: _, ...words } = getSiteSettings().photography ?? {};
  return <PhotographyPage {...words} roll={{ photos: pageOf(photos, page), page, pages: pagesOf(photos.length) }} />;
}
