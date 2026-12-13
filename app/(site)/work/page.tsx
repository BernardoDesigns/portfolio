import type { Metadata } from "next";
import { IndexList } from "@/components/IndexRow";
import { listPublicCaseStudies } from "@/lib/content/repo";

export const metadata: Metadata = { title: "Work" };

/** Every public case study in `order`, as index rows. Hidden ones never reach this list. */
export default function WorkIndex() {
  const rows = listPublicCaseStudies().map(({ slug, root: { props } }) => ({
    title: props.title,
    year: props.year,
    href: `/work/${slug}`,
  }));
  return (
    <main>
      <h1>Work</h1>
      <IndexList rows={rows} />
    </main>
  );
}
