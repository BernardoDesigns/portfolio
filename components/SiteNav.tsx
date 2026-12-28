import Link from "next/link";
import { closedSocial, siteConfig } from "../app/(site)/site-config";
import { SocialMenu } from "./SocialMenu";
import { SocialRow } from "./SocialRow";
import { ThemeSwitch } from "./ThemeSwitch";
import { STORY_TOLD } from "./home/story-told";

/**
 * The bar on top of a case study (Bernardo's hero sketch, Dec 13, 2026): the name goes home with the
 * scrub story already told (nobody sits through it twice), Work goes to the
 * index on the home page (the element with id "work"), then the social links and the theme switch, far right as on
 * the home page. The home page has its own masthead and does not draw this.
 *
 * His logo sits in front of the name, inside the same link, so the two light up and go home as one. The
 * smallest phones show his first name only (Dec 22, 2026).
 */
/**
 * In edit mode the bar is the same bar (Bernardo, Dec 18, 2026: the page must not change when editing starts), and its
 * two page links stay in edit mode: the name goes to home's edit page and Work to the index there. They are plain
 * links aimed at the top window, since on a case study the bar is drawn inside the editor's canvas frame.
 */
/**
 * While the whole site is locked (`closed`; Bernardo, Dec 28, 2026) the bar is his logo and name, the camera, the
 * envelope and the theme switch, at every width: no Work, no GitHub, no LinkedIn, no plus. The Under Construction page
 * wears it, and so does the photography page a visitor opens with the password through the lock. There the logo and
 * name still lead home, which shows the Under Construction page while the lock is on (Bernardo, Dec 28, 2026: "make it
 * so that the home button works and takes you back to the home page ... Even if it's still locked"). On the Under
 * Construction page itself (`here`) they are no link: it is where they would lead.
 */
export function SiteNav({ editing = false, closed = false, here = false }: { editing?: boolean; closed?: boolean; here?: boolean }) {
  const [home, work] = editing ? ["/edit", "/edit#work"] : [`/#${STORY_TOLD}`, "/#work"];
  const Go = editing ? "a" : Link;
  const top = editing ? { target: "_top" } : {};
  const name = (
    <>
      <span className="site-nav-logo" aria-hidden="true" />
      <span>
        Bernardo<span className="site-nav-surname"> Garcia</span>
      </span>
    </>
  );
  if (closed)
    return (
      <header className="site-nav" data-closed="">
        {here ? (
          <span className="site-nav-link">{name}</span>
        ) : (
          <Link href="/" className="site-nav-link">
            {name}
          </Link>
        )}
        <nav aria-label="Site">
          <SocialRow entries={closedSocial(siteConfig.social)} />
          <ThemeSwitch />
        </nav>
      </header>
    );
  return (
    <header className="site-nav">
      <Go href={home} className="site-nav-link" {...top}>
        {name}
      </Go>
      <nav aria-label="Site">
        <Go href={work} className="site-nav-link" {...top}>
          Work
        </Go>
        <SocialRow />
        <SocialMenu />
        <ThemeSwitch />
      </nav>
    </header>
  );
}
