import { ViewTransition, type ReactNode } from "react";
import { pourProps } from "@/components/case-transition";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteNav } from "@/components/SiteNav";
import { archivoItalic } from "../../../fonts/italic";

/** The one `<main>` of a case study: the content frame, whose content box is the 12 columns. The site layout draws the
 *  seams. It carries Archivo Italic: declared here, the file preloads on case study routes and nowhere else.
 *  Opening a study from an index row (a navigation typed `case-open`) enters this whole route: React only runs an enter
 *  for a boundary that no host element mounting with it wraps, so the boundary sits outside the `<main>`.
 *  The site bar sits above it and the home page's footer under it, each in the same frame. */
export default function CaseStudyLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <SiteNav />
      <ViewTransition {...pourProps}>
        <main className={`case-study ${archivoItalic.variable}`}>{children}</main>
      </ViewTransition>
      <SiteFooter className="case-foot" />
    </>
  );
}
