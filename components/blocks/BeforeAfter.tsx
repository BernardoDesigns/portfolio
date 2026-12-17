import type { Placement } from "../../lib/content/layout";
import type { BlockProps } from "../../lib/content/schema";
import { BeforeAfterBox } from "../BeforeAfterBox";
import { BlockImg } from "./Image";

/**
 * A server component, so the editor's render props never cross to the client: only the box, which holds the
 * slider, is a client component, and it lives in components/ because cms pins Video as the one client component
 * in this folder. The before image sets the box's shape, and the after image is cropped to it. `shape`
 * (width over height) sets the box instead, and both are cropped to it.
 */
export function BeforeAfter({ before, after, labels, startPosition, placement, shape }: BlockProps<"BeforeAfter"> & { placement?: Placement; shape?: number }) {
  return (
    <div role="group" aria-label="Before and after comparison" className="before-after" data-start={placement?.start} data-span={placement?.span}>
      <BeforeAfterBox start={Math.round(startPosition)} shape={shape}>
        <BlockImg image={before} span={placement?.span} shape={shape} boxed />
        <BlockImg image={after} span={placement?.span} shape={shape} boxed />
      </BeforeAfterBox>
      {labels.before || labels.after ? (
        <div className="ba-labels">
          {labels.before ? <p>{labels.before}</p> : null}
          {labels.after ? <p className="ba-label-after">{labels.after}</p> : null}
        </div>
      ) : null}
    </div>
  );
}
