import type { Placement } from "../../lib/content/layout";
import { SlabHeading } from "../SlabHeading";

/** With a placement, the root carries its columns for the stylesheet's row grid. Without one it keeps the default columns. */
export function SectionHeading({ eyebrow, title, anchor, placement }: { eyebrow?: string; title: string; anchor?: string; placement?: Placement }) {
  return (
    <div id={anchor || undefined} className="section-heading" data-start={placement?.start} data-span={placement?.span}>
      {eyebrow ? <p>{eyebrow}</p> : null}
      <SlabHeading as="h2" variant="section">
        {title}
      </SlabHeading>
    </div>
  );
}
