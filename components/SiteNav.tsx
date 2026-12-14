import Link from "next/link";
import { SocialRow } from "./SocialRow";
import { ThemeSwitch } from "./ThemeSwitch";

/**
 * The bar on top of a case study (Bernardo's hero sketch, Dec 13, 2026): the name goes home, Work goes to the
 * index on the home page (the element with id "work"), then the social links and the theme switch, far right as on
 * the home page. The home page has its own masthead and does not draw this.
 */
export function SiteNav() {
  return (
    <header className="site-nav">
      <Link href="/" className="site-nav-link">
        Bernardo Garcia
      </Link>
      <nav aria-label="Site">
        <Link href="/#work" className="site-nav-link">
          Work
        </Link>
        <SocialRow />
        <ThemeSwitch />
      </nav>
    </header>
  );
}
