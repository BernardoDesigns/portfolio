import type { Metadata } from "next";
import { ViewTransition } from "react";
import { drainProps } from "@/components/case-transition";
import { HomePage } from "@/components/home/HomePage";
import { previewOfItem } from "@/components/home/index-previews";
import { IndexList } from "@/components/IndexRow";
import { getGitHubActivity } from "@/lib/github/activity";
import { listIndex } from "@/lib/content/repo";
import { getSiteSettings } from "@/lib/content/site";
import { renderRichText } from "@/lib/puck/rich-text";
import type { CSSProperties } from "react";

export const metadata: Metadata = { title: "Bernardo Garcia" };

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
      </main>
    </ViewTransition>
  );
}
