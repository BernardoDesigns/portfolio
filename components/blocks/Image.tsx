import { isEdge, PRESETS } from "../../lib/content/layout";
import type { BlockProps } from "../../lib/content/schema";
import type { ReactNode } from "react";
import { Caption, captionWords, type CaptionValue } from "./Caption";
import { EmptySlot, shapeOf } from "./EmptySlot";
import { Picture, sizesFor, zoomOf } from "./Picture";
import { ZoomOpen } from "./ZoomOpen";

type ImageRef = BlockProps<"Image">["image"];

/**
 * Real width and height reserve the space before the file arrives. Blocks sit below the header, so they load lazily.
 * `span` is the columns the block keeps from 768px, which picks the file: a whole row when it has no placement.
 * `shape` is the box it fills, cropped; `boxed` says a box around it carries the shape instead.
 */
export function BlockImg({ image, span = 12, edge, shape, boxed, resizes, waits }: { image: ImageRef; span?: number; edge?: boolean; shape?: number; boxed?: boolean; resizes?: boolean; waits?: boolean }) {
  return <Picture src={image.src} alt={image.alt} width={image.width} height={image.height} sizes={sizesFor(span, zoomOf(image.width, image.height, shape), edge)} shape={boxed ? undefined : shape} resizes={resizes} waits={waits} />;
}

/** A web address opens in a new tab. A site path and a mailto: stay in this one. */
const isWebAddress = (href: string) => /^https?:/i.test(href);

/** With no alt (a draft) the link is named by the caption, or "Open" and where it goes: the host, the path, or the mailto: address. */
function nameWithoutAlt(href: string, caption?: CaptionValue) {
  if (captionWords(caption)) return captionWords(caption);
  if (isWebAddress(href)) return `Open ${new URL(href).host}`;
  return `Open ${href.replace(/^mailto:/i, "").split("?")[0]}`;
}

/**
 * The size picks the class that sets the seam columns the figure keeps. A placement's own columns win over it.
 * Puck hands every block its `puck` prop at runtime. On the editor canvas there is no anchor, so a click selects the block,
 * and the caption is a field typed in place, there once the image is.
 */
export function Image({ image, caption, size, placement, shape, link, puck }: Omit<BlockProps<"Image">, "caption"> & { caption?: CaptionValue; shape?: number; puck?: { isEditing?: boolean } }) {
  // Nothing uploaded yet: the slot, and never an img with no file behind it.
  const picture = image.src ? (
    <BlockImg image={image} span={placement?.span ?? PRESETS[size].span} edge={isEdge(placement)} shape={shape} resizes={puck?.isEditing} />
  ) : (
    <EmptySlot kind="Image" hint={puck?.isEditing ? "Drop an image here, or click to choose a file" : undefined} shape={shape ?? shapeOf(image)} resizes={puck?.isEditing} />
  );
  const href = puck?.isEditing || !image.src ? undefined : link;
  return (
    <figure className={`block-image block-image-${size}`} data-start={placement?.start} data-span={placement?.span} data-edge={isEdge(placement) ? "" : undefined}>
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
      <Caption caption={caption} editing={puck?.isEditing} filled={Boolean(image.src)} />
      {/* A public image with no link of its own opens larger. A linked one keeps its link. */}
      {image.src && !link && !puck?.isEditing ? <ZoomOpen label="See this image larger" /> : null}
    </figure>
  );
}
