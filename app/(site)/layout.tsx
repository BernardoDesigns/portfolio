import type { Metadata } from "next";
import { SiteFrame } from "@/components/SiteFrame";
import { SiteAnalytics } from "@/lib/analytics/site-analytics";
import { OWNER, TITLE_TEMPLATE } from "@/lib/content/seo";

/**
 * Every public page's title ends in his name, so a search result says whose page it is. Home's is its own
 * (page.tsx). The editor's pages and the 404 are outside this layout and keep theirs. Only the title is set here: a
 * canonical in a layout would be inherited by every page under it, the hidden and locked ones too.
 */
export const metadata: Metadata = { title: { template: TITLE_TEMPLATE, default: OWNER } };

/** Every public page: the grain, the seams over it, and the page (see SiteFrame), and its visit counted. */
export default function SiteLayout({ children }: LayoutProps<"/">) {
  return (
    <>
      <SiteAnalytics />
      <SiteFrame>{children}</SiteFrame>
    </>
  );
}
