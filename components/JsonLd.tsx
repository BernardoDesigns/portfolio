import { jsonLdText } from "@/lib/content/seo";

/**
 * A page's structured data, for a search engine: one script of data, which a browser never runs. It goes inside the
 * page's `<main>`, so the boundary a case study opens through still wraps that one element and nothing beside it
 * (app/(site)/page.tsx, work/[slug]/layout.tsx).
 */
export function JsonLd({ graph }: { graph: Parameters<typeof jsonLdText>[0] }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdText(graph) }} />;
}
