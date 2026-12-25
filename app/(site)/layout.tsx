import { SiteFrame } from "@/components/SiteFrame";
import { SiteAnalytics } from "@/lib/analytics/site-analytics";

/** Every public page: the grain, the seams over it, and the page (see SiteFrame), and its visit counted. */
export default function SiteLayout({ children }: LayoutProps<"/">) {
  return (
    <>
      <SiteAnalytics />
      <SiteFrame>{children}</SiteFrame>
    </>
  );
}
