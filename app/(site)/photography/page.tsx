import type { Metadata } from "next";
import { PhotographyPage } from "@/components/PhotographyPage";
import { pageOf, pagesOf } from "@/lib/content/photo-roll";
import { getSiteSettings } from "@/lib/content/site";
import { getFlickrPhotos, PHOTOSTREAM } from "@/lib/flickr/photos";

export const metadata: Metadata = { title: "Photography" };

/**
 * Bernardo's photographs: the Flickr icon in the bar and the footer lands here. The page's words, its photos and their
 * columns are edited on /edit/photography and live in content/site.json. Until the page has photos of its own it shows
 * the latest of the public Flickr photostream.
 */
export default async function Photography() {
  const { photos, ...page } = getSiteSettings().photography ?? {};
  if (photos) return <PhotographyPage {...page} roll={{ photos: pageOf(photos, 1), page: 1, pages: pagesOf(photos.length) }} />;
  return <PhotographyPage {...page} photos={await getFlickrPhotos()} more={PHOTOSTREAM} />;
}
