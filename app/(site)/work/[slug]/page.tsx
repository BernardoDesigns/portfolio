import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import { getPublicCaseStudy, listPublicSlugs } from "@/lib/content/repo";
import { renderCaseStudy } from "@/lib/puck/adapter";

export function generateStaticParams() {
  return listPublicSlugs().map((slug) => ({ slug }));
}

/** Request-scoped, so generateMetadata and the page share one load of the content. */
const lookup = cache((slug: string) => getPublicCaseStudy(slug));

/**
 * notFound() shows the not-found UI for a hidden or unknown slug. It does not set the status: under Cache Components
 * the prerendered shell is sent first, so on a first request the status can stay 200. proxy.ts gives the real 404.
 */
async function loadPublic(params: PageProps<"/work/[slug]">["params"]) {
  const study = lookup((await params).slug);
  if (!study) notFound();
  return study;
}

export async function generateMetadata({ params }: PageProps<"/work/[slug]">): Promise<Metadata> {
  const { title, seo } = (await loadPublic(params)).root.props;
  return { title: seo.title.trim() || title };
}

export default async function WorkPage({ params }: PageProps<"/work/[slug]">) {
  return renderCaseStudy(await loadPublic(params));
}
