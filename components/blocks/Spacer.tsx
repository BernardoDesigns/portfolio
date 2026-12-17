import type { CSSProperties } from "react";
import type { Placement } from "../../lib/content/layout";

type Props = { height: number; placement?: Placement };

/** Empty room `height` px tall, with nothing to announce. */
export function Spacer({ height, placement }: Props) {
  return <div aria-hidden="true" className="spacer" data-start={placement?.start} data-span={placement?.span} style={{ "--spacer-height": `${height}px` } as CSSProperties} />;
}
