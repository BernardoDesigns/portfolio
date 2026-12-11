import type { ReactNode } from "react";
import { archivoItalic } from "../../../fonts/italic";

/** The one `<main>` of a case study. It draws the 13 seams behind the header and every block, and
 *  carries Archivo Italic: declared here, the file preloads on case study routes and nowhere else. */
export default function CaseStudyLayout({ children }: { children: ReactNode }) {
  return <main className={`seam case-study ${archivoItalic.variable}`}>{children}</main>;
}
