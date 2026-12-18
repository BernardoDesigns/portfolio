import type { ReactNode } from "react";
import { SiteFooter } from "../SiteFooter";
import { SiteNav } from "../SiteNav";

/**
 * What stands around a case study's `<main>`, public or in edit mode: the site bar above, the footer under. The caller
 * brings its own main (the public one carries the page transition and the italic font), so this draws none.
 */
export function CaseShell({ editing = false, children }: { editing?: boolean; children: ReactNode }) {
  return (
    <>
      <SiteNav editing={editing} />
      {children}
      <SiteFooter className="case-foot" />
    </>
  );
}
