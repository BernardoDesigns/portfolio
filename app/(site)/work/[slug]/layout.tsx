import type { ReactNode } from "react";
import { archivoItalic } from "../../../fonts/italic";

/** The one `<main>` of a case study: the content frame, whose content box is the 12 columns. The site layout draws the
 *  seams. It carries Archivo Italic: declared here, the file preloads on case study routes and nowhere else. */
export default function CaseStudyLayout({ children }: { children: ReactNode }) {
  return <main className={`case-study ${archivoItalic.variable}`}>{children}</main>;
}
