import Link from "next/link";
import { ViewTransition, type ReactNode } from "react";
import { CASE_OPEN, drainProps } from "./case-transition";
import { ArrowGlyph, LockGlyph } from "./icons";

/** `locked`: the study is behind the password. Its row ends in a lock where the others have the arrow, and says so. */
export type IndexEntry = { title: string; href: string; locked?: boolean };

/** How a locked row ends (Bernardo, Dec 24, 2026): the lock in the arrow's place, and the words a screen reader needs. */
export function LockedWay() {
  return (
    <>
      <span className="sr-only">Password needed</span>
      <LockGlyph />
    </>
  );
}

const twoDigits = (position: number) => String(position).padStart(2, "0");

// One link that fills its row. The slab above it and the fill are in the token
// stylesheet (.slab, .index-row). The number comes from the row's position. A
// click on the row carries the type case-open: the list drains away and the
// study's headline slides in. The row ends in an arrow, so it reads as a link; the study's year is in its preview
// and on its page (Bernardo, Dec 23, 2026).
// `note` is edit mode's: words in front of the arrow. The public index never passes it.
// A locked row is a plain link with a full load, not a client navigation: its address answers each visitor on their own
// (the password page, or the study once they are let in), so nothing of it is prefetched or kept by the router.
// Edit mode never passes `locked`: there the row keeps its arrow, and the lock is the button beside it.
export function IndexRow({ position, title, href, locked = false, note }: IndexEntry & { position: number; note?: ReactNode }) {
  const row = (
    <>
      <span className="index-num" aria-hidden="true">{twoDigits(position)}</span>
      <span className="index-title">{title}</span>
      <span className="index-way">
        {note}
        {locked ? <LockedWay /> : <ArrowGlyph />}
      </span>
    </>
  );
  if (locked) {
    return (
      // A full load on purpose, see above.
      <a href={href} className="slab index-row" data-locked="">
        {row}
      </a>
    );
  }
  return (
    <Link href={href} className="slab index-row" transitionTypes={[CASE_OPEN]}>
      {row}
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
