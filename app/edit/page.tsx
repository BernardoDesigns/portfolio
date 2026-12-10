import { Suspense } from "react";
import Link from "next/link";
import { signOut } from "@/lib/auth/actions";
import { listForEditing } from "@/lib/edit/load";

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
      <ul>
        {studies.map(({ slug, draft }) => (
          <li key={slug}>
            <Link href={`/edit/work/${slug}`}>{slug}</Link>
            {draft ? " (draft)" : null}
          </li>
        ))}
      </ul>
      <form action={signOut}>
        <button type="submit">Sign out</button>
      </form>
    </>
  );
}
