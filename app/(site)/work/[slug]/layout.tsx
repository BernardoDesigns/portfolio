import { ViewTransition } from "react";
import { BackToTop } from "@/components/case/BackToTop";
import { CaseNeighbours } from "@/components/case/CaseNeighbours";
import { kindredOf, neighboursOf } from "@/components/case/neighbours";
import { pourProps } from "@/components/case-transition";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteNav } from "@/components/SiteNav";
import { listPublicCaseStudies } from "@/lib/content/repo";
import { archivoItalic } from "../../../fonts/italic";

/** The one `<main>` of a case study: the content frame, whose content box is the 12 columns. The site layout draws the
 *  seams. It carries Archivo Italic: declared here, the file preloads on case study routes and nowhere else.
 *  Opening a study from an index row (a navigation typed `case-open`) enters this whole route: React only runs an enter
 *  for a boundary that no host element mounting with it wraps, so the boundary sits outside the `<main>`.
 *  The site bar sits above it and the home page's footer under it, each in the same frame. The study ends with the smart pair
 *  (More like this, Something different) picked from the public studies' tags, or Previous and Next when it has none, then the back-to-top dot in its own band over the footer. */
export default async function CaseStudyLayout({ children, params }: LayoutProps<"/work/[slug]">) {
  const { slug } = await params;
  const order = listPublicCaseStudies().map((study) => ({ slug: study.slug, title: study.root.props.title, tags: study.root.props.tags ?? [] }));
  const kindred = kindredOf(order, slug);
  return (
    <>
      <SiteNav />
      <ViewTransition {...pourProps}>
        <main className={`case-study ${archivoItalic.variable}`}>
          {children}
          <CaseNeighbours {...(kindred.different ? kindred : neighboursOf(order, slug))} />
        </main>
      </ViewTransition>
      <BackToTop />
      <SiteFooter className="case-foot" />
    </>
  );
}
