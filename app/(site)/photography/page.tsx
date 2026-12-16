import type { Metadata } from "next";
import { PhotoStream } from "@/components/PhotoStream";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteNav } from "@/components/SiteNav";
import { SlabHeading } from "@/components/SlabHeading";
import { getFlickrPhotos, PHOTOSTREAM } from "@/lib/flickr/photos";

export const metadata: Metadata = { title: "Photography" };

/** The latest of Bernardo's public Flickr photostream, on the site: the Flickr icon in the bar and the footer lands here. */
export default async function PhotographyPage() {
  const photos = await getFlickrPhotos();
  return (
    <>
      <SiteNav />
      <main className="photography">
        <header>
          <SlabHeading as="h1" size="var(--photography-heading)">
            Photography
          </SlabHeading>
          <p>I notice things.</p>
        </header>
        <PhotoStream photos={photos} more={PHOTOSTREAM} />
      </main>
      <SiteFooter className="case-foot" />
    </>
  );
}
