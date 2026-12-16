import type { Metadata } from "next";
import { PhotographyPage } from "@/components/PhotographyPage";
import { getFlickrPhotos, PHOTOSTREAM } from "@/lib/flickr/photos";

export const metadata: Metadata = { title: "Photography" };

/** The latest of Bernardo's public Flickr photostream, on the site: the Flickr icon in the bar and the footer lands here. */
export default async function Photography() {
  return <PhotographyPage photos={await getFlickrPhotos()} more={PHOTOSTREAM} />;
}
