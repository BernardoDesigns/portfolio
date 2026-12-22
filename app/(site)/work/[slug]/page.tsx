import type { Metadata } from "next";
import { draftMode } from "next/headers";
import { notFound } from "next/navigation";
import { cache } from "react";
import { editorSession } from "@/lib/auth/gate";
import { getLinkableCaseStudy, listLinkableSlugs } from "@/lib/content/repo";
import { renderCaseStudy } from "@/lib/puck/adapter";
import { getDraftStores } from "@/lib/stores";

export function generateStaticParams() {
  return listLinkableSlugs().map((slug) => ({ slug }));
}

/**
 * The saved draft, only in Draft Mode and only with a live editor session: Draft Mode's cookie alone (copied, or
 * outliving a sign-out) never shows a draft. Prerenders see Draft Mode off, so they never read cookies or drafts.
 */
const preview = cache(async (slug: string) => {
  if (!(await draftMode()).isEnabled || !(await editorSession())) return undefined;
  return (await getDraftStores().drafts.load(slug))?.doc;
});

/** Request-scoped, so generateMetadata and the page share one load of the content. */
const lookup = cache((slug: string) => getLinkableCaseStudy(slug));

/**
 * notFound() shows the not-found UI for an unpublished or unknown slug. It does not set the status: under Cache Components
 * the prerendered shell is sent first, so on a first request the status can stay 200. proxy.ts gives the real 404.
 */
async function load(params: PageProps<"/work/[slug]">["params"]) {
  const { slug } = await params;
  const draft = await preview(slug);
  const study = draft ?? lookup(slug);
  if (!study) notFound();
  return { study, slug, draft: Boolean(draft) };
}

export async function generateMetadata({ params }: PageProps<"/work/[slug]">): Promise<Metadata> {
  const { title, seo, hidden } = (await load(params)).study.root.props;
  // A hidden study is for whoever has its link, so search engines are asked to leave it out.
  return { title: seo.title.trim() || title, ...(hidden ? { robots: { index: false, follow: false } } : {}) };
}

export default async function WorkPage({ params }: PageProps<"/work/[slug]">) {
  const { study, slug, draft } = await load(params);
  return (
    <>
      {draft ? (
        <p role="status">
          Draft preview. <a href={`/api/preview/exit?slug=${slug}`}>Exit preview</a>
        </p>
      ) : null}
      {renderCaseStudy(study)}
    </>
  );
}
