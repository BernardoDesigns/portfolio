import type { BlockProps } from "../../lib/content/schema";

type ImageRef = BlockProps<"Image">["image"];

/** Real width and height reserve the space before the file arrives. Blocks sit below the header, so they load lazily. */
export function BlockImg({ image }: { image: ImageRef }) {
  // eslint-disable-next-line @next/next/no-img-element -- next/image adds a style attribute, and this page is bare HTML
  return <img src={image.src} alt={image.alt} width={image.width} height={image.height} loading="lazy" decoding="async" />;
}

/** A web address opens in a new tab. A site path and a mailto: stay in this one. */
const isWebAddress = (href: string) => /^https?:/i.test(href);

/** With no alt (a draft) the link is named by the caption, or "Open" and where it goes: the host, the path, or the mailto: address. */
function nameWithoutAlt(href: string, caption?: string) {
  if (caption) return caption;
  if (isWebAddress(href)) return `Open ${new URL(href).host}`;
  return `Open ${href.replace(/^mailto:/i, "").split("?")[0]}`;
}

/**
 * The size picks the class that sets the seam columns the figure keeps. A placement's own columns win over it.
 * Puck hands every block its `puck` prop at runtime. On the editor canvas there is no anchor, so a click selects the block.
 */
export function Image({ image, caption, size, placement, link, puck }: BlockProps<"Image"> & { puck?: { isEditing?: boolean } }) {
  const picture = <BlockImg image={image} />;
  const href = puck?.isEditing ? undefined : link;
  return (
    <figure className={`block-image block-image-${size}`} data-start={placement?.start} data-span={placement?.span}>
      {href ? (
        <a
          href={href}
          aria-label={image.alt ? undefined : nameWithoutAlt(href, caption)}
          {...(isWebAddress(href) ? { target: "_blank", rel: "noreferrer" } : {})}
        >
          {picture}
        </a>
      ) : (
        picture
      )}
      {caption ? <figcaption>{caption}</figcaption> : null}
    </figure>
  );
}
