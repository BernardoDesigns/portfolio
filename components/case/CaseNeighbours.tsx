import Link from "next/link";
import { CASE_OPEN } from "../case-transition";
import { ArrowGlyph } from "../icons";
import { LockedWay } from "../IndexRow";
import type { Neighbour } from "./neighbours";

const twoDigits = (position: number) => String(position).padStart(2, "0");

/**
 * Previous and Next project at the end of a case study (Bernardo, Dec 18, 2026): the home index's own rows, numbered by
 * their place in the index, with the way they go, and the index's arrow, on the right. In edit mode the links stay in the editor.
 * On the public page a row opens its study as a home row does: this one drains away and the next headline slides in.
 * A study with labels in its eyebrow gets the smart pair instead (`kindredOf`): More like this, and Something different.
 * A locked study's row ends in the lock, as in the index, and opens with a full load: its address answers each visitor
 * on their own. In edit mode it keeps its arrow.
 */
export function CaseNeighbours({
  previous,
  next,
  like,
  different,
  editing = false,
}: {
  previous?: Neighbour;
  next?: Neighbour;
  like?: Neighbour;
  different?: Neighbour;
  editing?: boolean;
}) {
  const rows = [
    previous && { study: previous, way: "Previous", rel: "prev", key: "previous" },
    like && { study: like, way: "More like this", rel: undefined, key: "like" },
    next && { study: next, way: "Next", rel: "next", key: "next" },
    different && { study: different, way: "Something different", rel: undefined, key: "different" },
  ].filter((row) => row !== undefined);
  if (rows.length === 0) return null;
  return (
    <nav className="case-neighbours" aria-label="Suggested Projects">
      <p className="home-label">Suggested Projects</p>
      <ul className="index-list">
        {rows.map(({ study, way, rel, key }) => {
          const locked = !editing && study.locked === true;
          const row = (
            <>
              <span className="index-num" aria-hidden="true">
                {twoDigits(study.position)}
              </span>
              <span className="index-title">{study.title}</span>
              <span className="index-way" data-back={rel === "prev" ? "" : undefined}>
                {way}
                {locked ? <LockedWay /> : <ArrowGlyph />}
              </span>
            </>
          );
          return (
            <li key={key}>
              {locked ? (
                // A full load on purpose, as in IndexRow.
                <a href={`/work/${study.slug}`} rel={rel} className="slab index-row" data-locked="">
                  {row}
                </a>
              ) : (
                <Link href={editing ? `/edit/work/${study.slug}` : `/work/${study.slug}`} rel={rel} transitionTypes={editing ? undefined : [CASE_OPEN]} className="slab index-row">
                  {row}
                </Link>
              )}
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
