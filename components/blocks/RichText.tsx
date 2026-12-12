import type { Placement } from "../../lib/content/layout";
import { renderRichText, type RichTextDoc } from "../../lib/puck/rich-text";

/** With a placement, the root carries its columns for the stylesheet's row grid. Without one it keeps the default columns. */
export function RichText({ doc, placement }: { doc: RichTextDoc; placement?: Placement }) {
  return (
    <div className="rich-text" data-start={placement?.start} data-span={placement?.span}>
      {renderRichText(doc)}
    </div>
  );
}
