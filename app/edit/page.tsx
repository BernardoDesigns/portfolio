import { Suspense } from "react";
import { redirect } from "next/navigation";
import { signOut } from "@/lib/auth/actions";
import { editorSession } from "@/lib/auth/gate";

/** Bare until the editor lands (site styles it). Proxy gates this route; the page checks again. */
export default function EditHome() {
  return (
    <main>
      <h1>Edit</h1>
      <Suspense>
        <SignedIn />
      </Suspense>
    </main>
  );
}

async function SignedIn() {
  if (!(await editorSession())) redirect("/edit/sign-in");
  return (
    <form action={signOut}>
      <button type="submit">Sign out</button>
    </form>
  );
}
