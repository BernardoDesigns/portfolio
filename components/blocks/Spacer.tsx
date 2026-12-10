import type { BlockProps } from "../../lib/content/schema";

/** Empty room with nothing to announce. The size picks a class for its height. */
export function Spacer({ size }: BlockProps<"Spacer">) {
  return <div aria-hidden="true" className={`spacer spacer-${size}`} />;
}
