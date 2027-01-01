import type { Metadata } from "next";
import { PhotographyPage } from "@/components/PhotographyPage";
import { pageOf, pagesOf } from "@/lib/content/photo-roll";
import { addressOf, photographyDescription } from "@/lib/content/seo";
import { getSiteSettings } from "@/lib/content/site";
import { getFlickrPhotos, PHOTOSTREAM } from "@/lib/flickr/photos";

/**
 * Only ever the open page's: while it is hidden the proxy sends this address to the page behind the password
 * ([page]/page.tsx), whose metadata names no address and no sentence.
 */
export function generateMetadata(): Metadata {
  return { title: "Photography", description: photographyDescription(getSiteSettings().photography?.sentence), alternates: { canonical: addressOf("/photography") } };
}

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
