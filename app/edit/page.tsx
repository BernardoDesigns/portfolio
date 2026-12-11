import { Suspense } from "react";
import { signOut } from "@/lib/auth/actions";
import { listForEditing } from "@/lib/edit/load";
import { NewStudy } from "@/lib/edit/new-study";

/** Bare until site styles it (S9/S10). Proxy gates this route; listForEditing checks again. */
export default function EditHome() {
  return (
    <main>
      <h1>Edit</h1>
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
      <NewStudy />
      <ul aria-label="Case studies">
        {studies.map(({ slug, title, hidden, status }) => (
          <li key={slug}>
            {/* A full load: the editor reads its study fresh, never from a client cache. */}
            <a href={`/edit/work/${slug}`}>{title}</a> <code>{slug}</code>
            {hidden ? " · Hidden" : null} · {status}
          </li>
        ))}
      </ul>
      <form action={signOut}>
        <button type="submit">Sign out</button>
      </form>
    </>
  );
}
