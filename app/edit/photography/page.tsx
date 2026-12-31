import { Suspense } from "react";
import { SheetIn } from "@/lib/edit/sheet-in";
import { getBuildStopper } from "@/lib/stores";
import { PHOTOGRAPHY, PhotographyPage } from "@/components/PhotographyPage";
import { SiteFrame } from "@/components/SiteFrame";
import { HomeEditing } from "@/lib/edit/home-editing";
import { HomePointer } from "@/lib/edit/home-pointer";
import { photographyForEditing } from "@/lib/edit/load";
import { lockPasswordSet } from "@/lib/edit/lock";
import { PhotoRollEditor } from "@/lib/edit/photo-roll-editor";
import { PhotographyHeading, PhotographySentence, PhotosFrame } from "@/lib/edit/photography-fields";
import { PhotoStream } from "@/components/PhotoStream";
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
  const { page, change, drafted } = await photographyForEditing();
  // Whether the password for hidden pages is set, so its dialog says whether a new one replaces it. No answer reads as not set.
  const passwordSet = await lockPasswordSet().catch(() => false);
  // The Flickr feed is asked for only while the page has no photos of its own.
  const photos = page.photos ? [] : await getFlickrPhotos();
  const placement = page.placement ?? PHOTOGRAPHY.placement;
  return (
    <HomeEditing canStop={getBuildStopper() !== null} initial={change} drafted={drafted} page="photography" back="/photography" title="Photography" passwordSet={passwordSet}>
      <SiteFrame>
      <PhotographyPage
        editing
        more={page.photos ? undefined : PHOTOSTREAM}
        placement={placement}
        stream={
          // Its own photos, uploaded and ordered here. Until there is one, the Flickr feed the public page still shows.
          <PhotoRollEditor initial={page.photos} span={placement.span}>
            <PhotoStream photos={photos} span={placement.span} still />
          </PhotoRollEditor>
        }
        heading={<PhotographyHeading initial={page.heading || PHOTOGRAPHY.heading} />}
        sentence={<PhotographySentence initial={page.sentence ?? PHOTOGRAPHY.sentence} />}
        frame={(block) => <PhotosFrame initial={placement}>{block}</PhotosFrame>}
      />
      </SiteFrame>
      <HomePointer />
    </HomeEditing>
  );
}
