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
      {study ? <main className="seam case-study">{renderCaseStudy(study)}</main> : <main />}
      <SignInForm next={next} back={back} />
    </>
  );
}
