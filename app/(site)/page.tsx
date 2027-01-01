import type { Metadata } from "next";
import { ViewTransition } from "react";
import { drainProps } from "@/components/case-transition";
import { HomePage } from "@/components/home/HomePage";
import { previewOfItem } from "@/components/home/index-previews";
import { IndexList } from "@/components/IndexRow";
import { JsonLd } from "@/components/JsonLd";
import { getGitHubActivity } from "@/lib/github/activity";
import { listIndex } from "@/lib/content/repo";
import { GOOGLE_VERIFICATION, HOME_TITLE, addressOf, homeGraph } from "@/lib/content/seo";
import { getSiteSettings } from "@/lib/content/site";
import { PHOTOSTREAM } from "@/lib/flickr/photos";
import { renderRichText } from "@/lib/puck/rich-text";
import type { CSSProperties } from "react";
import { siteConfig } from "./site-config";

/** Home's title is whole as it is, with no ending, and the description is the root's. The address is its own: no layout sets one. */
export const metadata: Metadata = { title: { absolute: HOME_TITLE }, alternates: { canonical: addressOf("/") }, verification: { google: GOOGLE_VERIFICATION } };

/** His other profiles, for the structured data: the two the footer links to, and his photostream on Flickr. */
const PROFILES = [...siteConfig.social.filter(({ network }) => network === "github" || network === "linkedin").map(({ href }) => href), PHOTOSTREAM];

/**
 * Home, top to bottom as in Bernardo's Figma (Dec 13, 2026): the name and sentence pinned while the four lines rise
 * in, then the GitHub facade, the case study index and the social links wiping in from the left.
 */
export default async function Home() {
  const activity = await getGitHubActivity();
  // The sentence under the name and the story's lines are edited on /edit and lives in content/site.json.
  const { sentence, bio, bioPlacement, lines, locked } = getSiteSettings();
  // Formatted on /edit, or set to columns there, the bio is rich text in its own box; else it is the one plain paragraph.
  const words = bio ? renderRichText(bio) : sentence ? <p>{sentence}</p> : null;
  const placed = bioPlacement ? ({ "--frame-start": bioPlacement.start, "--frame-span": bioPlacement.span } as CSSProperties) : undefined;
  // The public studies, and the locked ones the index lists, by their cards: all the build has of them.
  const studies = listIndex(locked ?? []);
  const rows = studies.map(({ slug, title, locked }) => ({ title, href: `/work/${slug}`, locked }));
  const previews = studies.map(previewOfItem);
  // Opening a study from a row (case-open) drains this whole page. The boundary sits outside the `<main>`, because React
  // only runs an exit for a boundary that no removed host element wraps.
  return (
    <ViewTransition {...drainProps}>
      <main>
        <HomePage
          activity={activity}
          sentence={words && (bio || bioPlacement) ? <div className="rich-text home-bio" data-span={bioPlacement?.span} style={placed}>{words}</div> : words}
          lines={lines}
          index={<IndexList rows={rows} />}
          previews={previews}
        />
        {/* Inside the main, so the boundary above still wraps one host element and nothing else. */}
        <JsonLd graph={homeGraph(PROFILES)} />
      </main>
    </ViewTransition>
  );
}
