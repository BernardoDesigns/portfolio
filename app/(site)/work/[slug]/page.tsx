import type { Metadata } from "next";
import { draftMode } from "next/headers";
import { notFound } from "next/navigation";
import { cache } from "react";
import { PasswordPage } from "@/components/case/PasswordPage";
import { JsonLd } from "@/components/JsonLd";
import { editorSession } from "@/lib/auth/gate";
import { getLinkableCaseStudy, listStaticSlugs, lockedCardSlugs, offSite } from "@/lib/content/repo";
import { addressOf, describeStudy, studyGraph } from "@/lib/content/seo";
import { openLocked } from "@/lib/lock/actions";
import { ASK_PASSWORD, HiddenPage } from "@/components/oopsie/HiddenPage";
import { markedSlug } from "@/lib/lock/mark";
import { mayOpenLocked } from "@/lib/lock/visitor";
import { renderCaseStudy } from "@/lib/puck/adapter";
import { getDraftStores, getLockedStore, isSlug } from "@/lib/stores";

/**
 * A locked study's address reads the visitor's cookies with no boundary around it, so its page is sent whole and the
 * password form is there without JavaScript. That address has no static shell, which this allows.
 */
export const instant = false;

/** No locked study is ever prerendered: the build has no file for one, and a slug site.json lists as locked is left out whatever sits beside its card. */
export function generateStaticParams() {
  return listStaticSlugs().map((slug) => ({ slug }));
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

/** A locked study from the private store, once per request for the metadata and the page. Only ever asked after mayOpenLocked. */
const lookupLocked = cache(async (slug: string) => (await getLockedStore().read(slug))?.doc);

/**
 * notFound() shows the not-found UI for an unpublished or unknown slug. It does not set the status: under Cache Components
 * the prerendered shell is sent first, so on a first request the status can stay 200. proxy.ts gives the real 404.
 */
async function load(params: PageProps<"/work/[slug]">["params"]) {
  const { slug } = await params;
  const draft = await preview(slug);
  const study = draft ?? lookup(slug);
  if (!study) notFound();
  // Told to a search engine (its own address, its structured data) only as the sitemap tells it: the published page
  // of a study that is not hidden and that site.json does not list as locked. Never a draft preview. A study locked
  // since this build is sent to the marked address by the proxy, which serves the page as built only while it still
  // believes an older "not locked" (30 seconds) or the store doesn't answer (proxy.ts, work).
  const told = !draft && !study.root.props.hidden && !lockedCardSlugs().includes(slug);
  return { study, slug, draft: Boolean(draft), told };
}

export async function generateMetadata({ params }: PageProps<"/work/[slug]">): Promise<Metadata> {
  // A locked study's address never names the study to someone who hasn't been let in, and is never indexed.
  const locked = markedSlug((await params).slug);
  if (locked !== undefined) {
    const study = isSlug(locked) && (await mayOpenLocked()) ? await lookupLocked(locked) : undefined;
    return { title: study ? study.root.props.seo.title.trim() || study.root.props.title : "Private case study", robots: { index: false, follow: false } };
  }
  const { study, slug, told } = await load(params);
  const { title, seo, hidden } = study.root.props;
  const description = describeStudy(study.root.props);
  return {
    title: seo.title.trim() || title,
    // With no words of its own the page keeps the site's sentence.
    ...(description ? { description } : {}),
    // A hidden study is for whoever has its link, so search engines are asked to leave it out.
    ...(hidden ? { robots: { index: false, follow: false } } : {}),
    ...(told ? { alternates: { canonical: addressOf(`/work/${slug}`) } } : {}),
  };
}

export default async function WorkPage({ params, searchParams }: PageProps<"/work/[slug]">) {
  const locked = markedSlug((await params).slug);
  if (locked !== undefined) {
    return <Locked slug={locked} searchParams={searchParams} />;
  }
  const { study, slug, draft, told } = await load(params);
  return (
    <>
      {draft ? <PreviewNote slug={slug} /> : null}
      {renderCaseStudy(study)}
      {/* After the study, and inside the layout's main with it (work/[slug]/layout.tsx). */}
      {told ? <JsonLd graph={studyGraph(study)} /> : null}
    </>
  );
}

function PreviewNote({ slug }: { slug: string }) {
  return (
    <p role="status">
      Draft preview. <a href={`/api/preview/exit?slug=${slug}`}>Exit preview</a>
    </p>
  );
}

/**
 * A locked study's address, sent here by the proxy (lib/lock/mark). The visitor is checked before anything of the study
 * is read: without the password's cookie or an editor session, all that renders is the password page, which is given
 * the slug from the address and nothing else. With one, the study is read from the private store for this request.
 */
async function Locked({ slug, searchParams }: { slug: string } & Pick<PageProps<"/work/[slug]">, "searchParams">) {
  if (!isSlug(slug)) notFound();
  const draft = await preview(slug);
  if (!draft && !(await mayOpenLocked())) {
    // First the page that says it is hidden; its link asks this same address for the password dialog.
    const asked = await searchParams;
    if (!(ASK_PASSWORD in asked) && !("wrong" in asked)) return <HiddenPage />;
    return <PasswordPage slug={slug} wrong={"wrong" in asked} action={openLocked} />;
  }
  const study = draft ?? (await lookupLocked(slug));
  // An unpublished study has no page, locked or not; only its draft preview shows.
  if (!study || (!draft && offSite(study))) notFound();
  return (
    <>
      {draft ? <PreviewNote slug={slug} /> : null}
      {renderCaseStudy(study)}
    </>
  );
}
