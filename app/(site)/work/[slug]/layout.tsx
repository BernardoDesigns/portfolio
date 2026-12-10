import type { ReactNode } from "react";

/** The one `<main>` of a case study. It draws the 13 seams behind the header and every block. */
export default function CaseStudyLayout({ children }: { children: ReactNode }) {
  return <main className="seam case-study">{children}</main>;
}
