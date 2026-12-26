import { Suspense } from "react";
import { SheetIn } from "@/lib/edit/sheet-in";
import { getBuildStopper } from "@/lib/stores";
import { PHOTOGRAPHY, PhotographyPage } from "@/components/PhotographyPage";
import { SiteFrame } from "@/components/SiteFrame";
import { HomeEditing } from "@/lib/edit/home-editing";
import { HomePointer } from "@/lib/edit/home-pointer";
import { photographyForEditing } from "@/lib/edit/load";
import { PhotographyHeading, PhotographySentence, PhotosFrame } from "@/lib/edit/photography-fields";
import { getFlickrPhotos, PHOTOSTREAM } from "@/lib/flickr/photos";

/**
 * The photography page in edit mode (docs/specs/same-edit-mode.md): the same page as the public one, its heading and
 * sentence typed in place and its photo block resized on the columns. Every edit saves into the page's own draft, and
 * the bar publishes it, as on home and in a case study. Proxy gates this route; the loader checks again.
 */
export default function EditPhotography() {
  return (
    <>
      {/* Before the draft has loaded: the draft sheet comes down here on the way in. */}
      <SheetIn />
      <Suspense>
        <Photography />
      </Suspense>
    </>
  );
}

async function Photography() {
  const [{ page, change, drafted }, photos] = await Promise.all([photographyForEditing(), getFlickrPhotos()]);
  const placement = page.placement ?? PHOTOGRAPHY.placement;
  return (
    <HomeEditing canStop={getBuildStopper() !== null} initial={change} drafted={drafted} page="photography" back="/photography" title="Photography">
      <SiteFrame>
      <PhotographyPage
        editing
        photos={photos}
        more={PHOTOSTREAM}
        placement={placement}
        heading={<PhotographyHeading initial={page.heading || PHOTOGRAPHY.heading} />}
        sentence={<PhotographySentence initial={page.sentence ?? PHOTOGRAPHY.sentence} />}
        frame={(block) => <PhotosFrame initial={placement}>{block}</PhotosFrame>}
      />
      </SiteFrame>
      <HomePointer />
    </HomeEditing>
  );
}
