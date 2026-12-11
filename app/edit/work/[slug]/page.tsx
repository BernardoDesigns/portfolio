import { Suspense } from "react";
import { getPublicCaseStudy } from "@/lib/content/repo";
import { loadForEditing } from "@/lib/edit/load";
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
  return (
    <>
      {unreadableDraft ? <p>The draft couldn&apos;t be read, so this is the published page. Saving will ask before replacing it.</p> : null}
      {/* Walks set WALK=1: the walker can't type into an iframe. */}
      <Editor
        slug={slug}
        data={toEditorData(doc)}
        etag={etag}
        baseSha={baseSha}
        source={source}
        hasDraft={source === "draft" || unreadableDraft}
        iframe={process.env.WALK !== "1"}
        // Vercel sets the production domain on every deployment, previews too. Locally, this server's own page.
        liveUrl={`${process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : ""}/work/${slug}`}
        // The same list the proxy uses, so the exit never lands on a 404.
        exitTo={getPublicCaseStudy(slug) ? `/work/${slug}` : "/edit"}
      />
    </>
  );
}
