import type { BlockProps } from "../../lib/content/schema";

export function Quote({ text, attribution, role }: BlockProps<"Quote">) {
  const by = [attribution, role].map((part) => part?.trim()).filter(Boolean).join(", ");
  return (
    <figure className="quote">
      <blockquote>
        <p>{text}</p>
      </blockquote>
      {by ? <figcaption>{by}</figcaption> : null}
    </figure>
  );
}
