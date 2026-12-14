import { siteConfig, type SocialEntry } from "../app/(site)/site-config";
import { EmailGlyph, FlickrGlyph, GitHubGlyph, LinkedInGlyph, XGlyph } from "./icons";
import { IconLink } from "./IconLink";

const glyphs = { github: GitHubGlyph, linkedin: LinkedInGlyph, flickr: FlickrGlyph, x: XGlyph, email: EmailGlyph };

// One icon link per entry, in the entry order. No entries, no list.
export function SocialRow({ entries = siteConfig.social }: { entries?: SocialEntry[] }) {
  if (entries.length === 0) return null;
  return (
    <ul className="flex list-none gap-1 p-0">
      {entries.map(({ network, label, href }) => {
        const Glyph = glyphs[network];
        return (
          <li key={network}>
            <IconLink icon={<Glyph />} label={label} href={href} />
          </li>
        );
      })}
    </ul>
  );
}
