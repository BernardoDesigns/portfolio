import { itemOf, plainText as wordsOf, type IndexItem } from "@/lib/content/card";
import { labelLine } from "@/lib/content/labels";
import type { CaseStudy } from "@/lib/content/schema";
import type { RichTextDoc } from "@/lib/puck/rich-text";

/**
 * What an index row shows of a study before it is opened, on home and at the end of a study: on a mouse in the window,
 * on a phone in the dock. `meta` is the client and the role: the year is the case study page's (Bernardo, Dec 25, 2026).
 * `labels`: the study's labels on one line of their own, over the meta; left out when it has none. `locked`: its link asks for the password, and the call to action says so.
 */
export type IndexPreview = { href: string; title: string; meta: string; summary: string; labels?: string; locked?: boolean };

/** A summary's words alone, on one line: marks dropped, a line break or a new paragraph read as a space. */
export const plainText = (doc: RichTextDoc): string => wordsOf(doc);

/** The mono line over a preview's title. An empty field leaves no stray dot. */
export const metaLine = (...fields: (string | number)[]) => fields.filter(Boolean).join(" · ");

/** An index row's preview: a public study's, or a locked study's from its card, with the same meta, title and summary. */
export const previewOfItem = ({ slug, title, client, role, summary, labels, locked }: IndexItem): IndexPreview => ({
  href: `/work/${slug}`,
  title,
  meta: metaLine(client, role),
  summary,
  ...(labels?.length ? { labels: labelLine(labels) } : {}),
  ...(locked ? { locked: true } : {}),
});

/** A study's preview, as its index row shows it. */
export const previewOf = (study: CaseStudy): IndexPreview => previewOfItem(itemOf(study));
