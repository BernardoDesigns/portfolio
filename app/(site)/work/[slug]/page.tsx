import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getPublicCaseStudy, listPublicSlugs } from "@/lib/content/repo";
import { renderCaseStudy } from "@/lib/puck/adapter";

export function generateStaticParams() {
  return listPublicSlugs().map((slug) => ({ slug }));
}

/** Hidden and unknown slugs both answer 404. With Cache Components a slug outside generateStaticParams still renders at runtime. */
async function loadPublic(params: PageProps<"/work/[slug]">["params"]) {
  const study = getPublicCaseStudy((await params).slug);
  if (!study) notFound();
  return study;
}

export async function generateMetadata({ params }: PageProps<"/work/[slug]">): Promise<Metadata> {
  return { title: (await loadPublic(params)).root.props.title };
}

export default async function WorkPage({ params }: PageProps<"/work/[slug]">) {
  return renderCaseStudy(await loadPublic(params));
}
