import Link from "next/link";
import { ViewTransition, type ReactNode } from "react";
import { CASE_OPEN, drainProps } from "./case-transition";
import { ArrowGlyph } from "./icons";

export type IndexEntry = { title: string; href: string };

const twoDigits = (position: number) => String(position).padStart(2, "0");

// One link that fills its row. The slab above it and the fill are in the token
// stylesheet (.slab, .index-row). The number comes from the row's position. A
// click on the row carries the type case-open: the list drains away and the
// study's headline slides in. The row ends in an arrow, so it reads as a link; the study's year is in its preview
// and on its page (Bernardo, Dec 23, 2026).
// `note` is edit mode's: words in front of the arrow. The public index never passes it.
export function IndexRow({ position, title, href, note }: IndexEntry & { position: number; note?: ReactNode }) {
  return (
    <Link href={href} className="slab index-row" transitionTypes={[CASE_OPEN]}>
      <span className="index-num" aria-hidden="true">{twoDigits(position)}</span>
      <span className="index-title">{title}</span>
      <span className="index-way">
        {note}
        <ArrowGlyph />
      </span>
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
