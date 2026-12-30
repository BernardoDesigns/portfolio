import { Suspense } from "react";
import { SheetIn } from "@/lib/edit/sheet-in";
import { getBuildStopper, getStores } from "@/lib/stores";
import { getLinkableCaseStudy } from "@/lib/content/repo";
import { listForEditing, loadForEditing } from "@/lib/edit/load";
import { Editor } from "@/lib/puck/editor";
import { toEditorData } from "@/lib/puck/editor-data";

/** Bare chrome until site styles it (S9/S10). Proxy gates this route; loadForEditing checks again. */
export default function EditCaseStudy({ params, searchParams }: PageProps<"/edit/work/[slug]">) {
  return (
    <>
      {/* Before the draft has loaded: the draft sheet comes down here on the way in. */}
      <SheetIn />
      <Suspense>
        <Loaded params={params} searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Loaded({ params, searchParams }: Pick<PageProps<"/edit/work/[slug]">, "params" | "searchParams">) {
  const { slug } = await params;
  const unpublished = "unpublished" in (await searchParams);
  const { doc, source, unreadableDraft, etag, baseSha } = await loadForEditing(slug);
  // The editor's index, hidden studies too, each saying whether it is hidden: the label picker offers every study's
  // labels, and the case study end picks its rows from the ones visitors see.
  const listed = await listForEditing();
  const studies = listed.map(({ slug, title, labels, hidden }) => ({ slug, title, labels, hidden }));
  const mine = listed.find((study) => study.slug === slug);
  return (
    <>
      {/* Walks set WALK=1: the walker can't type into an iframe. */}
      <Editor
        slug={slug}
        canStop={getBuildStopper() !== null}
        // Home's draft, if one waits: this study's Publish takes it along (lib/edit/actions.ts, homeAlong).
        homeWaiting={await getStores().home.load().then((draft) => draft !== null, () => true)}
        data={toEditorData(doc)}
        etag={etag}
        baseSha={baseSha}
        hasDraft={source === "draft" || unreadableDraft}
        unreadable={unreadableDraft}
        studies={studies}
        shelf={await getStores().labels.load().catch(() => [])}
        unpublished={unpublished}
        live={mine !== undefined && mine.status !== "Draft" && !mine.offSite}
        iframe={process.env.WALK !== "1"}
        // The same list the proxy uses, so the exit never lands on a 404: a study in the build, or a locked one, whose
        // address the editor's session opens. Home is /edit's public side.
        exitTo={getLinkableCaseStudy(slug) || (mine?.locked && !mine.offSite) ? `/work/${slug}` : "/"}
      />
    </>
  );
}
