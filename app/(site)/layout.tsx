import { SiteFrame } from "@/components/SiteFrame";

/** Every public page: the grain, the seams over it, and the page (see SiteFrame). */
export default function SiteLayout({ children }: LayoutProps<"/">) {
  return <SiteFrame>{children}</SiteFrame>;
}
