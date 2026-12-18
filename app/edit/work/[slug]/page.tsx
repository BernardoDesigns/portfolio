import { Suspense } from "react";
import { getPublicCaseStudy } from "@/lib/content/repo";
import { listForEditing, loadForEditing } from "@/lib/edit/load";
import { Editor } from "@/lib/puck/editor";
import { toEditorData } from "@/lib/puck/editor-data";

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
  const { doc, source, unreadableDraft, etag, baseSha } = await loadForEditing(slug);
  // The editor's index, hidden studies too: the case study end walks it, so every study has a way in while editing.
  const studies = (await listForEditing()).map(({ slug, title, tags }) => ({ slug, title, tags }));
  return (
    <>
      {/* Walks set WALK=1: the walker can't type into an iframe. */}
      <Editor
        slug={slug}
        data={toEditorData(doc)}
        etag={etag}
        baseSha={baseSha}
        hasDraft={source === "draft" || unreadableDraft}
        unreadable={unreadableDraft}
        studies={studies}
        iframe={process.env.WALK !== "1"}
        // The same list the proxy uses, so the exit never lands on a 404. Home is /edit's public side.
        exitTo={getPublicCaseStudy(slug) ? `/work/${slug}` : "/"}
      />
    </>
  );
}
