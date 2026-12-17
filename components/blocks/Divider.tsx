import type { CSSProperties } from "react";
import type { Placement } from "../../lib/content/layout";

type Props = { space: number; placement?: Placement };

/** A 6px rule with `space` px above and below it, in place of the block gap. The room is the block's own box. */
export function Divider({ space, placement }: Props) {
  return <hr className="divider" data-start={placement?.start} data-span={placement?.span} style={{ "--divider-space": `${space}px` } as CSSProperties} />;
}
