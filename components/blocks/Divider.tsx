import type { BlockProps } from "../../lib/content/schema";

/** The size picks a class: the room above and below, in place of the block gap. */
export function Divider({ size }: BlockProps<"Divider">) {
  return <hr className={`divider divider-${size}`} />;
}
