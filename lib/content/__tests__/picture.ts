import type { CaseStudy } from "../schema";

type ImageBlock = Extract<CaseStudy["content"][number], { type: "Image" }>;
type Picture = ImageBlock["props"]["image"];
const ID = "own-picture";

/**
 * Gives a test's study a picture of its own: an Image block at the end, replaced when called again. The tests that
 * follow a study's uploads through a publish, a lock or a copy used its cover for this until the cover image left
 * (Dec 25, 2026).
 */
export function withPicture<T extends { content: CaseStudy["content"] }>(doc: T, picture: Partial<Picture> & { src: string }): T {
  const block = { type: "Image", props: { id: ID, image: { alt: "", width: 800, height: 400, ...picture }, size: "inline" } } as ImageBlock;
  doc.content = [...doc.content.filter((each) => each.props.id !== ID), block];
  return doc;
}

/** That picture, as the study holds it now. */
export const pictureOf = (doc: { content: CaseStudy["content"] }): Picture | undefined =>
  (doc.content.find((each) => each.props.id === ID) as ImageBlock | undefined)?.props.image;
