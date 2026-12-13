import Link from "next/link";
import { ViewTransition } from "react";
import { CASE_OPEN, drainProps, morphProps } from "./case-transition";

export type IndexEntry = { title: string; year: number; href: string };

const twoDigits = (position: number) => String(position).padStart(2, "0");

// One link that fills its row. The slab above it and the fill are in the token
// stylesheet (.slab, .index-row). The number comes from the row's position. The
// title's transition name pairs it with the study's headline, so a click on the
// row (which carries the type case-open) grows its type into that headline while
// the rest of the list drains away.
export function IndexRow({ position, title, year, href }: IndexEntry & { position: number }) {
  return (
    <Link href={href} className="slab index-row" transitionTypes={[CASE_OPEN]}>
      <span className="index-num" aria-hidden="true">{twoDigits(position)}</span>
      <ViewTransition {...morphProps(title)}>
        <span className="index-title">{title}</span>
      </ViewTransition>
      <span className="index-year">{year}</span>
    </Link>
  );
}

// A slab above every row and one below the last. With no rows, nothing renders.
// The list drains to the ground when a case study opens; it sits right under its
// boundary because React only exits one that no host element wraps.
export function IndexList({ rows }: { rows: IndexEntry[] }) {
  if (rows.length === 0) return null;
  return (
    <ViewTransition {...drainProps}>
      <ul className="index-list">
        {rows.map((row, i) => (
          <li key={row.href}>
            <IndexRow position={i + 1} {...row} />
          </li>
        ))}
      </ul>
    </ViewTransition>
  );
}
