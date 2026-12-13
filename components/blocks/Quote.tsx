import { Fragment, type ReactElement } from "react";
import type { Placement } from "../../lib/content/layout";
import type { BlockProps } from "../../lib/content/schema";

type Part = string | ReactElement | undefined;
type Props = Omit<BlockProps<"Quote">, "attribution" | "role"> & { attribution?: Part; role?: Part; placement?: Placement };

/** A string is trimmed and dropped when empty. An element is rendered as given and counts as present. */
const present = (part: Part) => (typeof part === "string" ? part.trim() : part);

export function Quote({ text, attribution, role, placement }: Props) {
  const parts = [attribution, role].map(present).filter(Boolean);
  // Strings stay one text node, so the server markup is the same as before the widening.
  const by = parts.every((part) => typeof part === "string")
    ? parts.join(", ")
    : parts.map((part, i) => (
        <Fragment key={i}>
          {i ? ", " : null}
          {part}
        </Fragment>
      ));
  return (
    <figure className="quote" data-start={placement?.start} data-span={placement?.span}>
      <blockquote>
        <p>{text}</p>
      </blockquote>
      {by.length ? <figcaption>{by}</figcaption> : null}
    </figure>
  );
}
