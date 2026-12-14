import type { Metadata } from "next";
import { Facade } from "@/components/home/Facade";
import { HomeStory } from "@/components/home/HomeStory";
import { ScrollDot } from "@/components/home/ScrollDot";
import { WipeIn } from "@/components/home/WipeIn";
import { IndexList } from "@/components/IndexRow";
import { SocialRow } from "@/components/SocialRow";
import { ThemeSwitch } from "@/components/ThemeSwitch";
import { getGitHubActivity } from "@/lib/github/activity";
import { listPublicCaseStudies } from "@/lib/content/repo";

export const metadata: Metadata = { title: "Bernardo Garcia" };

const LINES = ["Understand it", "Sketch it", "Build it", "Ship it"];
// Placeholder from the Figma sketch until Bernardo writes his line (it moves to content/site.json later).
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
      <div className="home">
        <HomeStory
          lines={LINES}
          header={
            <>
              <div className="home-top">
                <ThemeSwitch />
              </div>
              <h1 className="home-mast">
                <span>Bernardo</span> <span>Garcia</span>
              </h1>
              <p className="home-sentence">{SENTENCE}</p>
              <hr className="home-rule" />
              <ScrollDot />
            </>
          }
        />
        <WipeIn className="home-rest">
          <div data-wipe>
            <hr className="home-rule" />
            <Facade activity={activity} />
          </div>
          <p className="home-label" data-wipe>
            Selected work
          </p>
          <IndexList rows={rows} />
          <footer className="home-foot" data-wipe>
            <SocialRow />
            <p>© 2026 Bellwether Designs</p>
          </footer>
        </WipeIn>
      </div>
    </main>
  );
}
