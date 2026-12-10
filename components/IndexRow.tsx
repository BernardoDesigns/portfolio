import Link from "next/link";

export type IndexEntry = { title: string; year: number; href: string };

const twoDigits = (position: number) => String(position).padStart(2, "0");

// One link that fills its row. The slab above it and the fill are in the token
// stylesheet (.slab, .index-row). The number comes from the row's position.
export function IndexRow({ position, title, year, href }: IndexEntry & { position: number }) {
  return (
    <Link href={href} className="slab index-row">
      <span className="index-num">{twoDigits(position)}</span>
      <span className="index-title">{title}</span>
      <span className="index-year">{year}</span>
    </Link>
  );
}

// A slab above every row and one below the last. With no rows, nothing renders.
export function IndexList({ rows }: { rows: IndexEntry[] }) {
  if (rows.length === 0) return null;
  return (
    <ul className="index-list">
      {rows.map((row, i) => (
        <li key={row.href}>
          <IndexRow position={i + 1} {...row} />
        </li>
      ))}
    </ul>
  );
}
