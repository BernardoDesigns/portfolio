import { startingPlacement } from "../content/layout";
import type { BlockProps, BlockType } from "../content/schema";

/** An image still to upload: the draft schema takes an empty src, and its size holds a box on the page meanwhile. */
const image = { src: "", alt: "", width: 1600, height: 900 };

type Fresh = { [T in BlockType]: Omit<BlockProps<T>, "id"> };

/**
 * What a block holds when it's added from the picker: empty, so a draft saves with it and the page shows a slot to
 * fill. Publish asks for the rest. Rich text is HTML while editing (editor-data.ts). Content blocks start on their own
 * columns (layout.ts), so each is carried at its width and takes a neighbour from the first drag. A caption starts as
 * an empty string: Puck draws the field typed in place only where the key holds one (editor-data.ts drops it on save).
 */
export const NEW_BLOCKS: Fresh = {
  SectionHeading: { title: "", placement: startingPlacement("SectionHeading") },
  RichText: { doc: "<p></p>" as unknown as BlockProps<"RichText">["doc"], placement: startingPlacement("RichText") },
  Image: { image, caption: "", size: "inline", placement: startingPlacement("Image", "inline") },
  Video: { vimeoUrl: "", videoId: "", mode: "player", poster: { src: "", width: 1280, height: 720 }, aspect: 16 / 9, caption: "", placement: startingPlacement("Video") },
  BeforeAfter: { before: image, after: image, labels: { before: "Before", after: "After" }, startPosition: 50, placement: startingPlacement("BeforeAfter") },
  SlideShow: { slides: [], placement: startingPlacement("SlideShow") },
  Embed: { url: "", aspect: 16 / 9, caption: "", placement: startingPlacement("Embed") },
  Divider: { space: 48 },
  Spacer: { height: 48 },
};
