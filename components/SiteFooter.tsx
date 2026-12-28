import Link from "next/link";
import type { ComponentProps } from "react";
import { closedSocial, siteConfig } from "../app/(site)/site-config";
import { SocialRow } from "./SocialRow";
import { ThemeSwitch } from "./ThemeSwitch";

/**
 * The one footer, on the home page and under every case study: Work, the social links and the theme switch, the same
 * set as the header (Bernardo, Dec 18 and 23, 2026: the end of a page offers what its top does, without the scroll), then
 * the copyright line. While the whole site is locked (`closed`) it holds what the header does then: the camera, the
 * envelope and the theme switch (Bernardo, Dec 28, 2026).
 */
export function SiteFooter({ className, closed = false, ...rest }: ComponentProps<"footer"> & { closed?: boolean }) {
  return (
    <footer className={className ? `site-foot ${className}` : "site-foot"} {...rest}>
      <nav className="site-foot-nav" aria-label="Footer">
        {closed ? null : (
          <Link href="/#work" className="site-nav-link">
            Work
          </Link>
        )}
        <SocialRow entries={closed ? closedSocial(siteConfig.social) : undefined} />
        <ThemeSwitch />
      </nav>
      <p>© 2027 BernardoDesigns</p>
    </footer>
  );
}
