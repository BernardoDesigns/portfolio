import type { Metadata } from "next";
import { HomePage } from "@/components/home/HomePage";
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
  // The sentence under the name is edited on /edit and lives in content/site.json.
  const { sentence } = getSiteSettings();
  const rows = listPublicCaseStudies().map(({ slug, root: { props } }) => ({
    title: props.title,
    year: props.year,
    href: `/work/${slug}`,
  }));
  return (
    <main>
      <HomePage
        activity={activity}
        sentence={sentence ? <p>{sentence}</p> : null}
        index={<IndexList rows={rows} />}
      />
    </main>
  );
}
