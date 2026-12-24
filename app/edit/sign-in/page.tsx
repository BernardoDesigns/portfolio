import { Suspense } from "react";
import { redirect } from "next/navigation";
import { Grain } from "@/components/Grain";
import { editorSession } from "@/lib/auth/gate";
import { safeNext } from "@/lib/auth/next-path";
import { signInScene } from "@/lib/edit/sign-in";
import { renderCaseStudy } from "@/lib/puck/adapter";
import { SignInForm } from "./sign-in-form";

/** The dialog over the page you asked to edit. Proxy lets this route through; a live session skips it. */
export default function SignInPage({ searchParams }: PageProps<"/edit/sign-in">) {
  return (
    <Suspense>
      <Scene searchParams={searchParams} />
    </Suspense>
  );
}

async function Scene({ searchParams }: Pick<PageProps<"/edit/sign-in">, "searchParams">) {
  const raw = (await searchParams).next;
  // A live session skips the dialog, before any case study is read.
  if (await editorSession()) redirect(safeNext(raw));
  const { next, study, back } = signInScene(raw);
  return (
    <>
      <Grain />
      {/* Only what the public can already see. A hidden, unpublished or unknown study gets the bare ground. */}
      {study ? <main className="seam case-study">{renderCaseStudy(study)}</main> : <Print />}
      <SignInForm next={next} back={back} />
    </>
  );
}

/** The bare ground is Bernardo's fingerprint, under a wash of the ground at 55 percent so the dark dialog doesn't sit on
 *  stark white, and darker in dark mode for the same reason. The dialog's usual dim is off here: the wash does its job. Only
 *  the sign-in dialog's, since this page stays in the document, hidden, when the editor opens over it. */
function Print() {
  return (
    <>
      <style>{"body:has(main[data-print]) .editor-dialog:has([autocomplete='current-password'])::backdrop { background: transparent; }"}</style>
      <main
        data-print=""
        aria-hidden
        style={{
          position: "fixed",
          inset: 0,
          background:
            "linear-gradient(color-mix(in srgb, var(--ground) 55%, transparent), color-mix(in srgb, var(--ground) 55%, transparent)), url(/fingerprint.webp) center / cover no-repeat",
        }}
      />
    </>
  );
}
