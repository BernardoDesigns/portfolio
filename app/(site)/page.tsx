import type { Metadata } from "next";
import { HomePage } from "@/components/home/HomePage";
import { IndexList } from "@/components/IndexRow";
import { getGitHubActivity } from "@/lib/github/activity";
import { listPublicCaseStudies } from "@/lib/content/repo";

export const metadata: Metadata = { title: "Bernardo Garcia" };

// Placeholder from the Figma sketch until Bernardo writes his line (it moves to content/site.json with the cms PR).
const SENTENCE =
  "One line about what I do and who I do it for. Two lines at most, so it reads at a glance.";

/**
 * Home, top to bottom as in Bernardo's Figma (Dec 13, 2026): the name and sentence pinned while the four lines rise
 * in, then the GitHub facade, the case study index and the social links wiping in from the left.
 */
export default async function Home() {
  const activity = await getGitHubActivity();
  const rows = listPublicCaseStudies().map(({ slug, root: { props } }) => ({
    title: props.title,
    year: props.year,
    href: `/work/${slug}`,
  }));
  return (
    <main>
      <HomePage
        activity={activity}
        sentence={<p>{SENTENCE}</p>}
        index={<IndexList rows={rows} />}
      />
    </main>
  );
}
