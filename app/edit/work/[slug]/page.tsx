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
  const { doc, source, unreadableDraft } = await loadForEditing(slug);
  return (
    <>
      <p>Not saved yet. Reloading or leaving this page loses your changes. Opened from the {source === "draft" ? "draft" : "published page"}.</p>
      {unreadableDraft ? <p>The draft couldn&apos;t be read, so this is the published page.</p> : null}
      {/* Walks set WALK=1: the walker can't type into an iframe. */}
      <Editor doc={doc} iframe={process.env.WALK !== "1"} />
    </>
  );
}
