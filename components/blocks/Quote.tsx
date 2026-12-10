import { Fragment, type ReactElement } from "react";
import type { BlockProps } from "../../lib/content/schema";

type Part = string | ReactElement | undefined;
type Props = Omit<BlockProps<"Quote">, "attribution" | "role"> & { attribution?: Part; role?: Part };

/** A string is trimmed and dropped when empty. An element is rendered as given and counts as present. */
const present = (part: Part) => (typeof part === "string" ? part.trim() : part);

export function Quote({ text, attribution, role }: Props) {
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
    <figure className="quote">
      <blockquote>
        <p>{text}</p>
      </blockquote>
      {by.length ? <figcaption>{by}</figcaption> : null}
    </figure>
  );
}
