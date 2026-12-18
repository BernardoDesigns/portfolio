import { Suspense } from "react";
import { Grain } from "@/components/Grain";
import { HomePage, LINES } from "@/components/home/HomePage";
import { Seams } from "@/components/Seams";
import { signOut } from "@/lib/auth/actions";
import { getGitHubActivity } from "@/lib/github/activity";
import { IndexEditor } from "@/lib/edit/index-editor";
import { HomePointer } from "@/lib/edit/home-pointer";
import { LinesField } from "@/lib/edit/lines-field";
import { HomeEditing } from "@/lib/edit/home-editing";
import { homeForEditing } from "@/lib/edit/load";
import { SentenceField } from "@/lib/edit/sentence-field";

/**
 * Home in edit mode: the same page as the public home, at rest, under the edit dot, with its sentence and its story's
 * lines typed in place and the index's rows in their edit states (open, hide, reorder, and New case study as the last
 * row). Every edit saves into the home draft, and the bar at the bottom right publishes it, as in a case study. Proxy gates this route; the loaders
 * check again.
 */
export default function EditHome() {
  return (
    <>
      {/* The public pages' frame (app/(site)/layout.tsx): the paper, the seams and the margins stay when editing starts. */}
      <Grain />
      <Seams />
      <div className="site">
        <main>
          <h1 className="sr-only">Edit</h1>
          <Suspense>
            <Home />
          </Suspense>
        </main>
      </div>
    </>
  );
}

async function Home() {
  const [{ studies, sentence, lines, change, drafted }, activity] = await Promise.all([homeForEditing(), getGitHubActivity()]);
  return (
    <HomeEditing initial={change} drafted={drafted}>
      <HomePage
        editing
        activity={activity}
        sentence={<SentenceField initial={sentence} />}
        words={<LinesField initial={lines.length ? lines : LINES} />}
        index={<IndexEditor studies={studies.map(({ slug, title, year, hidden }) => ({ id: slug, title, year, hidden, href: `/edit/work/${slug}` }))} />}
      />
      <HomePointer />
      <form action={signOut}>
        <button type="submit" className="edit-control">Sign out</button>
      </form>
    </HomeEditing>
  );
}
