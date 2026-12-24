import { ViewTransition } from "react";
import { BackToTop } from "@/components/case/BackToTop";
import { CaseNeighbours } from "@/components/case/CaseNeighbours";
import { CaseShell } from "@/components/case/CaseShell";
import { RowPreviews } from "@/components/case/RowPreviews";
import { kindredOf, neighboursOf } from "@/components/case/neighbours";
import { studyProps } from "@/components/case-transition";
import { previewOf } from "@/components/home/index-previews";
import { listPublicCaseStudies } from "@/lib/content/repo";
import { markedSlug } from "@/lib/lock/mark";
import { mayOpenLocked } from "@/lib/lock/visitor";
import { archivoItalic } from "../../../fonts/italic";

/** The one `<main>` of a case study: the content frame, whose content box is the 12 columns. The site layout draws the
 *  seams. It carries Archivo Italic: declared here, the file preloads on case study routes and nowhere else.
 *  Opening a study from an index row, on home or at the end of another study (a navigation typed `case-open`) enters this whole route: React only runs an enter
 *  for a boundary that no host element mounting with it wraps, so the boundary sits outside the `<main>`.
 *  CaseShell draws the site bar above it and the home page's footer under it, each in the same frame, as it does in
 *  the editor's canvas. The study ends with the smart pair (More like this, Something different) picked from the public
 *  studies' tags, or Previous and Next when it has none, each with the home index's
 *  preview, then the back-to-top dot in its own band over the footer. */
export default async function CaseStudyLayout({ children, params }: LayoutProps<"/work/[slug]">) {
  const { slug } = await params;
  // A locked study without the password is its password page alone: nothing of a case study stands around it.
  if (markedSlug(slug) !== undefined && !(await mayOpenLocked())) return <>{children}</>;
  const studies = listPublicCaseStudies();
  const order = studies.map((study) => ({ slug: study.slug, title: study.root.props.title, tags: study.root.props.tags ?? [] }));
  const kindred = kindredOf(order, slug);
  const ends = kindred.different ? kindred : neighboursOf(order, slug);
  const linked = Object.values(ends).map((study) => study?.slug);
  const previews = studies.filter((study) => linked.includes(study.slug)).map(previewOf);
  return (
    <CaseShell>
      <ViewTransition {...studyProps}>
        <main className={`case-study ${archivoItalic.variable}`}>
          {children}
          <CaseNeighbours {...ends} />
        </main>
      </ViewTransition>
      {previews.length > 0 ? <RowPreviews previews={previews} /> : null}
      <BackToTop />
    </CaseShell>
  );
}
