import type { BlockProps } from "../../lib/content/schema";

/** Each label is the term and its value the description. A div per pair is valid inside a dl and keeps pairs together. */
export function Metrics({ items }: BlockProps<"Metrics">) {
  return (
    <dl className="metrics">
      {items.map((item, i) => (
        <div key={i}>
          <dt>{item.label}</dt>
          <dd>{item.value}</dd>
        </div>
      ))}
    </dl>
  );
}
