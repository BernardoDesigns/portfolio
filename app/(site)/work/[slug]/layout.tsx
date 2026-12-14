import type { ReactNode } from "react";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteNav } from "@/components/SiteNav";
import { archivoItalic } from "../../../fonts/italic";

/** The one `<main>` of a case study: the content frame, whose content box is the 12 columns. The site layout draws the
 *  seams. It carries Archivo Italic: declared here, the file preloads on case study routes and nowhere else.
 *  The site bar sits above it and the home page's footer under it, each in the same frame. */
export default function CaseStudyLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <SiteNav />
      <main className={`case-study ${archivoItalic.variable}`}>{children}</main>
      <SiteFooter className="case-foot" />
    </>
  );
}
