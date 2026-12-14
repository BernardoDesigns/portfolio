import { Suspense } from "react";
import { HomePage } from "@/components/home/HomePage";
import { signOut } from "@/lib/auth/actions";
import { getGitHubActivity } from "@/lib/github/activity";
import { IndexEditor } from "@/lib/edit/index-editor";
import { listForEditing, sentenceForEditing } from "@/lib/edit/load";
import { SentenceField } from "@/lib/edit/sentence-field";

/**
 * Home in edit mode: the same page as the public home, at rest, with its sentence typed in place and the index's rows
 * in their edit states (open, hide, reorder, and New case study as the last row). Proxy gates this route; the loaders
 * check again.
 */
export default function EditHome() {
  return (
    <main>
      <h1 className="sr-only">Edit</h1>
      <Suspense>
        <Home />
      </Suspense>
    </main>
  );
}

async function Home() {
  const [studies, sentence, activity] = await Promise.all([listForEditing(), sentenceForEditing(), getGitHubActivity()]);
  return (
    <>
      <HomePage
        editing
        activity={activity}
        sentence={<SentenceField initial={sentence} />}
        index={<IndexEditor studies={studies.map(({ slug, title, year, hidden }) => ({ id: slug, title, year, hidden, href: `/edit/work/${slug}` }))} />}
      />
      <form action={signOut}>
        <button type="submit">Sign out</button>
      </form>
    </>
  );
}
