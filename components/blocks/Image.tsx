import type { BlockProps } from "../../lib/content/schema";

type ImageRef = BlockProps<"Image">["image"];

/** Real width and height reserve the space before the file arrives. Blocks sit below the header, so they load lazily. */
export function BlockImg({ image }: { image: ImageRef }) {
  // eslint-disable-next-line @next/next/no-img-element -- next/image adds a style attribute, and this page is bare HTML
  return <img src={image.src} alt={image.alt} width={image.width} height={image.height} loading="lazy" decoding="async" />;
}

export function Image({ image, caption }: BlockProps<"Image">) {
  return (
    <figure>
      <BlockImg image={image} />
      {caption ? <figcaption>{caption}</figcaption> : null}
    </figure>
  );
}
