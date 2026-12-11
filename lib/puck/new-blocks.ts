import type { BlockProps, BlockType } from "../content/schema";

/** An image still to upload: the draft schema takes an empty src, and its size holds a box on the page meanwhile. */
const image = { src: "", alt: "", width: 1600, height: 900 };

type Fresh = { [T in BlockType]: Omit<BlockProps<T>, "id"> };

/**
 * What a block holds when it's added from the picker: empty, so a draft saves with it and the page shows a slot to
 * fill. Publish asks for the rest. Rich text is HTML while editing (editor-data.ts).
 */
export const NEW_BLOCKS: Fresh = {
  SectionHeading: { title: "" },
  RichText: { doc: "<p></p>" as unknown as BlockProps<"RichText">["doc"] },
  Image: { image, size: "inline" },
  Gallery: { layout: "grid", columns: 2, images: [] },
  Video: { vimeoUrl: "", videoId: "", mode: "player", poster: { src: "", width: 1280, height: 720 }, aspect: 16 / 9 },
  BeforeAfter: { before: image, after: image, labels: { before: "Before", after: "After" }, startPosition: 50 },
  Quote: { text: "" },
  Metrics: { items: [{ value: "", label: "" }] },
  Divider: { size: "md" },
  Spacer: { size: "md" },
};
