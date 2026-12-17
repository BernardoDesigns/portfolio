import type { CSSProperties } from "react";
import type { Placement } from "../../lib/content/layout";
import { SlabHeading } from "../SlabHeading";

/** With a placement, the root carries its columns for the stylesheet's row grid. Without one it keeps the default columns.
 *  `minHeight` is the least height in px the block keeps: room under the words, which are never cut off. */
export function SectionHeading({ eyebrow, title, anchor, placement, minHeight }: { eyebrow?: string; title: string; anchor?: string; placement?: Placement; minHeight?: number }) {
  return (
    <div id={anchor || undefined} className="section-heading" data-start={placement?.start} data-span={placement?.span} style={minHeight ? ({ "--min-height": `${minHeight}px` } as CSSProperties) : undefined}>
      {eyebrow ? <p>{eyebrow}</p> : null}
      <SlabHeading as="h2" variant="section">
        {title}
      </SlabHeading>
    </div>
  );
}
