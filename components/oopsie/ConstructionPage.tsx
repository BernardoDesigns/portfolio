import { siteConfig } from "../../app/(site)/site-config";
import { SocialRow } from "../SocialRow";
import { ThemeSwitch } from "../ThemeSwitch";
import { ConstructionStage } from "./ConstructionStage";

/**
 * What a visitor sees while the whole site is locked: the theme switch and nothing that leads anywhere on the site. The
 * envelope stays, so a visitor can still write to him (Bernardo, Dec 26, 2026). It asks for no data, so it stands with the rest of the site closed. Draw it inside the site layout's frame.
 */
export function ConstructionPage() {
  return (
    <div className="build">
      <header>
        <SocialRow entries={siteConfig.social.filter((entry) => entry.network === "email")} />
        <ThemeSwitch />
      </header>
      <ConstructionStage />
    </div>
  );
}
