import type { Metadata } from "next";
import { ViewTransition } from "react";
import { drainProps } from "@/components/case-transition";
import { HomePage } from "@/components/home/HomePage";
import { metaLine, plainText } from "@/components/home/index-previews";
import { IndexList } from "@/components/IndexRow";
import { getGitHubActivity } from "@/lib/github/activity";
import { listPublicCaseStudies } from "@/lib/content/repo";
import { getSiteSettings } from "@/lib/content/site";

export const metadata: Metadata = { title: "Bernardo Garcia" };

/**
 * Home, top to bottom as in Bernardo's Figma (Dec 13, 2026): the name and sentence pinned while the four lines rise
 * in, then the GitHub facade, the case study index and the social links wiping in from the left.
 */
export default async function Home() {
  const activity = await getGitHubActivity();
  // The sentence under the name and the story's lines are edited on /edit and lives in content/site.json.
  const { sentence, lines } = getSiteSettings();
  const studies = listPublicCaseStudies();
  const rows = studies.map(({ slug, root: { props } }) => ({
    title: props.title,
    year: props.year,
    href: `/work/${slug}`,
  }));
  const previews = studies.map(({ slug, root: { props } }) => ({
    href: `/work/${slug}`,
    title: props.title,
    meta: metaLine(props.client, props.role, props.year),
    summary: plainText(props.summary),
  }));
  // Opening a study from a row (case-open) drains this whole page. The boundary sits outside the `<main>`, because React
  // only runs an exit for a boundary that no removed host element wraps.
  return (
    <ViewTransition {...drainProps}>
      <main>
        <HomePage
          activity={activity}
          sentence={sentence ? <p>{sentence}</p> : null}
          lines={lines}
          index={<IndexList rows={rows} />}
          previews={previews}
        />
      </main>
    </ViewTransition>
  );
}
