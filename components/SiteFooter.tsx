import Link from "next/link";
import type { ComponentProps } from "react";
import { SocialRow } from "./SocialRow";

/**
 * The one footer, on the home page and under every case study: Work and the social links, as in the header (Bernardo,
 * Dec 18, 2026: a way back to the index from the end of a page without the scroll), then the copyright line.
 */
export function SiteFooter({ className, ...rest }: ComponentProps<"footer">) {
  return (
    <footer className={className ? `site-foot ${className}` : "site-foot"} {...rest}>
      <nav className="site-foot-nav" aria-label="Footer">
        <Link href="/#work" className="site-nav-link">
          Work
        </Link>
        <SocialRow />
      </nav>
      <p>© 2027 BernardoDesigns</p>
    </footer>
  );
}
