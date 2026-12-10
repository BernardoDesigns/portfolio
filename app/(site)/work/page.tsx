import type { Metadata } from "next";
import Link from "next/link";
import { listPublicCaseStudies } from "@/lib/content/repo";

export const metadata: Metadata = { title: "Work" };

/** Every public case study in `order`. Hidden ones never reach this list. Bare until the site lane styles the index row. */
export default function WorkIndex() {
  return (
    <main>
      <h1>Work</h1>
      <ol>
        {listPublicCaseStudies().map(({ slug, root: { props } }) => (
          <li key={slug}>
            <Link href={`/work/${slug}`}>
              {props.title} <span>{props.year}</span>
            </Link>
          </li>
        ))}
      </ol>
    </main>
  );
}
