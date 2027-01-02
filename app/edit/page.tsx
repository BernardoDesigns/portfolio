import { Suspense } from "react";
import { SheetIn } from "@/lib/edit/sheet-in";
import { getBuildStopper } from "@/lib/stores";
import { HomePage, LINES } from "@/components/home/HomePage";
import { labelLine } from "@/lib/content/labels";
import { SiteFrame } from "@/components/SiteFrame";
import { getGitHubActivity } from "@/lib/github/activity";
import { IndexEditor } from "@/lib/edit/index-editor";
import { HomePointer } from "@/lib/edit/home-pointer";
import { LinesField } from "@/lib/edit/lines-field";
import { HomeEditing } from "@/lib/edit/home-editing";
import { homeForEditing } from "@/lib/edit/load";
import { BioField } from "@/lib/edit/bio-field";
import { inPublishAll, isProtected } from "@/lib/edit/slugs";

/**
 * Home in edit mode: the same page as the public home, at rest, under the edit dot, with its bio typed like a text block, its story's
 * lines typed in place and the index's rows in their edit states (open, hide, reorder, and New case study as the last
 * row). Every edit saves into the home draft, and the bar at the bottom right publishes it, as in a case study. Proxy gates this route; the loaders
 * check again.
 */
export default function EditHome() {
  return (
    // The public pages' frame: the paper, the seams and the margins stay when editing starts.
    <SiteFrame>
      <main>
        <h1 className="sr-only">Edit</h1>
        {/* Before the draft has loaded: the draft sheet comes down here on the way in. */}
        <SheetIn />
        <Suspense>
          <Home />
        </Suspense>
      </main>
    </SiteFrame>
  );
}

async function Home() {
  const [{ studies, sentence, bio, lines, change, drafted, passwordSet }, activity] = await Promise.all([homeForEditing(), getGitHubActivity()]);
  return (
    // The lock's state for the rows: useStudyLocks (lib/edit/home-editing) hands it on, with the press and the password.
    <HomeEditing
      canStop={getBuildStopper() !== null}
      // What Publish all would send: on the site, with a stored draft, not taken off the site, never a sample.
      waiting={studies.filter((study) => study.status === "Unpublished changes" && !study.offSite && inPublishAll(study.slug)).map((study) => study.slug)}
      initial={change} drafted={drafted} locked={Object.fromEntries(studies.map((study) => [study.slug, study.locked]))} passwordSet={passwordSet}>
      <HomePage
        editing
        activity={activity}
        sentence={<BioField initial={bio.bio} sentence={sentence} placement={bio.bioPlacement} />}
        words={<LinesField initial={lines.length ? lines : LINES} />}
        // Each row's window, as the public home has it: the study as the editor would open it. Never marked locked: here a row opens its editor.
        previews={studies.map(({ slug, title, summary, labels }) => ({ href: `/edit/work/${slug}`, title, summary, ...(labels.length ? { labels: labelLine(labels) } : {}) }))}
        index={<IndexEditor studies={studies.map(({ slug, title, year, hidden, offSite, status }) => ({ id: slug, title, year, hidden, status, live: status !== "Draft" && !offSite, noLock: isProtected(slug), href: `/edit/work/${slug}` }))} />}
      />
      <HomePointer />
    </HomeEditing>
  );
}
