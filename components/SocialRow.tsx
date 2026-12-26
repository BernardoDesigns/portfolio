import { siteConfig, type SocialEntry } from "../app/(site)/site-config";
import { CameraGlyph, EmailGlyph, GitHubGlyph, LinkedInGlyph, XGlyph } from "./icons";
import { IconLink } from "./IconLink";

/** Each network's icon, for the icon row and for the phone list's rows. */
export const glyphs = { github: GitHubGlyph, linkedin: LinkedInGlyph, flickr: CameraGlyph, x: XGlyph, email: EmailGlyph };

// One icon link per entry, in the entry order. No entries, no list. Each item names its glyph, so the styles can
// set every gap from ink to ink (the nav rhythm in globals.css).
export function SocialRow({ entries = siteConfig.social }: { entries?: SocialEntry[] }) {
  if (entries.length === 0) return null;
  return (
    <ul className="social-row">
      {entries.map(({ network, label, href }) => {
        const Glyph = glyphs[network];
        return (
          <li key={network} data-glyph={network}>
            <IconLink icon={<Glyph />} label={label} href={href} />
          </li>
        );
      })}
    </ul>
  );
}
