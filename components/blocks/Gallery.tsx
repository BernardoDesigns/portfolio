import type { Placement } from "../../lib/content/layout";
import type { BlockProps } from "../../lib/content/schema";
import { BlockImg } from "./Image";

/** The column count picks a class. Below 600px the styles show two columns whatever it says. A placed gallery ignores it from
 *  768px: images at least 2 columns wide, so half its span in images per row, at most 4, at most its own count. */
export function Gallery({ images, columns, placement }: BlockProps<"Gallery"> & { placement?: Placement }) {
  const perRow = placement && Math.max(1, Math.min(images.length, 4, Math.floor(placement.span / 2)));
  return (
    <ul className={`gallery gallery-${columns}`} data-start={placement?.start} data-span={placement?.span} data-per-row={perRow}>
      {images.map((image, i) => (
        <li key={i}>
          <BlockImg image={image} />
        </li>
      ))}
    </ul>
  );
}
