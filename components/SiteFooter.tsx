import Link from "next/link";
import type { ComponentProps } from "react";
import { SocialRow } from "./SocialRow";
import { ThemeSwitch } from "./ThemeSwitch";

/**
 * The one footer, on the home page and under every case study: Work, the social links and the theme switch, the same
 * set as the header (Bernardo, Dec 18 and 23, 2026: the end of a page offers what its top does, without the scroll), then
 * the copyright line.
 */
export function SiteFooter({ className, ...rest }: ComponentProps<"footer">) {
  return (
    <footer className={className ? `site-foot ${className}` : "site-foot"} {...rest}>
      <nav className="site-foot-nav" aria-label="Footer">
        <Link href="/#work" className="site-nav-link">
          Work
        </Link>
        <SocialRow />
        <ThemeSwitch />
      </nav>
      <p>© 2027 BernardoDesigns</p>
    </footer>
  );
}
