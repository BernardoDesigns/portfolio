import type { BlockProps } from "../../lib/content/schema";
import { BlockImg } from "./Image";

/** Two figures side by side in source order. The site lane adds the slider later. */
export function BeforeAfter({ before, after, labels }: BlockProps<"BeforeAfter">) {
  return (
    <div>
      <figure>
        <BlockImg image={before} />
        {labels.before ? <figcaption>{labels.before}</figcaption> : null}
      </figure>
      <figure>
        <BlockImg image={after} />
        {labels.after ? <figcaption>{labels.after}</figcaption> : null}
      </figure>
    </div>
  );
}
