import Link from "next/link";
import type { Neighbour } from "./neighbours";

const twoDigits = (position: number) => String(position).padStart(2, "0");

/**
 * Previous and Next project at the end of a case study (Bernardo, Dec 18, 2026): the home index's own rows, numbered by
 * their place in the index, with the way they go on the right. In edit mode the links stay in the editor.
 * A study with tags gets the smart pair instead (`kindredOf`): More like this, and Something different.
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
    previous && { study: previous, way: "← Previous", rel: "prev", key: "previous" },
    like && { study: like, way: "More like this →", rel: undefined, key: "like" },
    next && { study: next, way: "Next →", rel: "next", key: "next" },
    different && { study: different, way: "Something different →", rel: undefined, key: "different" },
  ].filter((row) => row !== undefined);
  if (rows.length === 0) return null;
  return (
    <nav className="case-neighbours" aria-label="More work">
      <p className="home-label">More work</p>
      <ul className="index-list">
        {rows.map(({ study, way, rel, key }) => (
          <li key={key}>
            <Link
              href={editing ? `/edit/work/${study.slug}` : `/work/${study.slug}`}
              rel={rel}
              className="slab index-row"
            >
              <span className="index-num" aria-hidden="true">
                {twoDigits(study.position)}
              </span>
              <span className="index-title">{study.title}</span>
              <span className="index-year">{way}</span>
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
