import type { Metadata } from "next";
import { IndexList } from "@/components/IndexRow";
import { listIndex } from "@/lib/content/repo";
import { getSiteSettings } from "@/lib/content/site";

export const metadata: Metadata = { title: "Work" };

/** Every public case study in `order`, as index rows, and the locked ones the index lists, each ending in a lock. Hidden ones never reach this list. */
export default function WorkIndex() {
  const rows = listIndex(getSiteSettings().locked ?? []).map(({ slug, title, year, locked }) => ({ title, year, href: `/work/${slug}`, locked }));
  return (
    <main>
      <h1>Work</h1>
      <IndexList rows={rows} />
    </main>
  );
}
