import { Grain } from "@/components/Grain";
import { Seams } from "@/components/Seams";

/** Every public page: the grain, the seams over it, and the page, whose main the stylesheet's `.site > main` frames. */
export default function SiteLayout({ children }: LayoutProps<"/">) {
  return (
    <>
      <Grain />
      <Seams />
      <div className="site">{children}</div>
    </>
  );
}
