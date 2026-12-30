import type { ReactNode } from "react";
import { BoardPour } from "./BoardPour";
import { Grain } from "./Grain";
import { Seams } from "./Seams";

/** The page's frame, public or in edit mode: the grain, the seams over it, and the page, whose main the stylesheet's `.site > main` frames.
 *  Last, on the seams' own level under the page, the boards that pour while a case study opens from a row. */
export function SiteFrame({ children }: { children: ReactNode }) {
  return (
    <>
      <Grain />
      <Seams />
      <div className="site">{children}</div>
      <BoardPour />
    </>
  );
}
