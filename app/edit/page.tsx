import { Suspense } from "react";
import { signOut } from "@/lib/auth/actions";
import { IndexEditor } from "@/lib/edit/index-editor";
import { listForEditing } from "@/lib/edit/load";

/** The index in edit mode. Proxy gates this route; listForEditing checks again. */
export default function EditHome() {
  return (
    <main className="case-study">
      <h1 className="sr-only">Edit</h1>
      <Suspense>
        <CaseStudies />
      </Suspense>
    </main>
  );
}

async function CaseStudies() {
  const studies = await listForEditing();
  return (
    <>
      <IndexEditor studies={studies.map(({ slug, title, year, hidden }) => ({ id: slug, title, year, hidden, href: `/edit/work/${slug}` }))} />
      <form action={signOut}>
        <button type="submit">Sign out</button>
      </form>
    </>
  );
}
