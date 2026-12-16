import type { Metadata } from "next";
import { PhotographyPage } from "@/components/PhotographyPage";
import { getSiteSettings } from "@/lib/content/site";
import { getFlickrPhotos, PHOTOSTREAM } from "@/lib/flickr/photos";

export const metadata: Metadata = { title: "Photography" };

/** The latest of Bernardo's public Flickr photostream, on the site: the Flickr icon in the bar and the footer lands here.
 *  Its words and the photos' columns are edited on /edit/photography and live in content/site.json. */
export default async function Photography() {
  return <PhotographyPage {...getSiteSettings().photography} photos={await getFlickrPhotos()} more={PHOTOSTREAM} />;
}
