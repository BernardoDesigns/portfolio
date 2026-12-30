import { ViewTransition } from "react";
import { PourStart } from "@/components/BoardPour";
import { BackToTop } from "@/components/case/BackToTop";
import { CaseNeighbours } from "@/components/case/CaseNeighbours";
import { CaseShell } from "@/components/case/CaseShell";
import { Lightbox } from "@/components/case/Lightbox";
import { RowPreviews } from "@/components/case/RowPreviews";
import { kindredOf, neighboursOf } from "@/components/case/neighbours";
import { studyProps } from "@/components/case-transition";
import { previewOfItem } from "@/components/home/index-previews";
import { listIndex } from "@/lib/content/repo";
import { getSiteSettings } from "@/lib/content/site";
import { markedSlug } from "@/lib/lock/mark";
import { mayOpenLocked } from "@/lib/lock/visitor";
import { archivoItalic } from "../../../fonts/italic";

/** The one `<main>` of a case study: the content frame, whose content box is the 12 columns. The site layout draws the
 *  seams. It carries Archivo Italic: declared here, the file preloads on case study routes and nowhere else.
 *  Opening a study from an index row, on home or at the end of another study (a navigation typed `case-open`) enters this whole route: React only runs an enter
 *  for a boundary that no host element mounting with it wraps, so the boundary sits outside the `<main>`.
 *  CaseShell draws the site bar above it and the home page's footer under it, each in the same frame, as it does in
 *  the editor's canvas. The study ends with the smart pair (More like this, Something different) picked from the public
 *  studies' eyebrow labels, or Previous and Next when it has none, each with the home index's
 *  preview, then PourStart, which starts the board pour behind the page when a row opened this study, then the back-to-top dot in its own band over the footer. The rows come from the index as visitors see it,
 *  so a locked study the index lists takes its place among them, by its card, which carries its labels, and a
 *  locked study opened with the password finds its own neighbours. */
export default async function CaseStudyLayout({ children, params }: LayoutProps<"/work/[slug]">) {
  const { slug } = await params;
  // A locked study without the password is its password page alone: nothing of a case study stands around it.
  const locked = markedSlug(slug);
  if (locked !== undefined && !(await mayOpenLocked())) return <>{children}</>;
  const own = locked ?? slug;
  const order = listIndex(getSiteSettings().locked ?? []);
  const kindred = kindredOf(order, own);
  const ends = kindred.different ? kindred : neighboursOf(order, own);
  const linked = Object.values(ends).map((study) => study?.slug);
  const previews = order.filter((study) => linked.includes(study.slug)).map(previewOfItem);
  return (
    <CaseShell>
      <ViewTransition {...studyProps}>
        <main className={`case-study ${archivoItalic.variable}`}>
          {children}
          <CaseNeighbours {...ends} />
          <PourStart slug={own} />
        </main>
      </ViewTransition>
      {previews.length > 0 ? <RowPreviews previews={previews} /> : null}
      <BackToTop />
      <Lightbox />
    </CaseShell>
  );
}
