import type { ReactNode } from "react";
import { Grain } from "./Grain";
import { Seams } from "./Seams";

/** The page's frame, public or in edit mode: the grain, the seams over it, and the page, whose main the stylesheet's `.site > main` frames. */
export function SiteFrame({ children }: { children: ReactNode }) {
  return (
    <>
      <Grain />
      <Seams />
      <div className="site">{children}</div>
    </>
  );
}
