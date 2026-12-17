import type { CSSProperties } from "react";
import type { Placement } from "../../lib/content/layout";
import { renderRichText, type RichTextDoc } from "../../lib/puck/rich-text";

/** With a placement, the root carries its columns for the stylesheet's row grid. Without one it keeps the default columns.
 *  `minHeight` is the least height in px the block keeps: room under the words, which are never cut off. */
export function RichText({ doc, placement, minHeight }: { doc: RichTextDoc; placement?: Placement; minHeight?: number }) {
  return (
    <div className="rich-text" data-start={placement?.start} data-span={placement?.span} style={minHeight ? ({ "--min-height": `${minHeight}px` } as CSSProperties) : undefined}>
      {renderRichText(doc)}
    </div>
  );
}
