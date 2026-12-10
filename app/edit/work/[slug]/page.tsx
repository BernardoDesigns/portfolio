import { Suspense } from "react";
import { loadForEditing } from "@/lib/edit/load";
import { Editor } from "@/lib/puck/editor";

/** Bare chrome until site styles it (S9/S10). Proxy gates this route; loadForEditing checks again. */
export default function EditCaseStudy({ params }: PageProps<"/edit/work/[slug]">) {
  return (
    <Suspense>
      <Loaded params={params} />
    </Suspense>
  );
}

async function Loaded({ params }: Pick<PageProps<"/edit/work/[slug]">, "params">) {
  const { slug } = await params;
  const { doc, source } = await loadForEditing(slug);
  return (
    <>
      <p>Not saved yet. Changes stay in this tab until saving arrives. Opened from the {source}.</p>
      {/* Walks set WALK=1: the walker can't type into an iframe. */}
      <Editor doc={doc} iframe={process.env.WALK !== "1"} />
    </>
  );
}
