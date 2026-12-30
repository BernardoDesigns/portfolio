import { itemOf, plainText as wordsOf, type IndexItem } from "@/lib/content/card";
import { labelLine } from "@/lib/content/labels";
import type { CaseStudy } from "@/lib/content/schema";
import type { RichTextDoc } from "@/lib/puck/rich-text";

/**
 * What an index row shows of a study before it is opened, on home and at the end of a study: on a mouse in the window,
 * on a phone in the dock. `labels`: the study's labels, the one mono line over the title; left out when it has none. The
 * client and the role are not shown here: with the labels over them the window was "too cluttered" (Bernardo, Dec 30,
 * 2026). They stay in the study's own eyebrow. `locked`: its link asks for the password, and the call to action says so.
 */
export type IndexPreview = { href: string; title: string; summary: string; labels?: string; locked?: boolean };

/** A summary's words alone, on one line: marks dropped, a line break or a new paragraph read as a space. */
export const plainText = (doc: RichTextDoc): string => wordsOf(doc);

/** An index row's preview: a public study's, or a locked study's from its card, with the same labels, title and summary. */
export const previewOfItem = ({ slug, title, summary, labels, locked }: IndexItem): IndexPreview => ({
  href: `/work/${slug}`,
  title,
  summary,
  ...(labels?.length ? { labels: labelLine(labels) } : {}),
  ...(locked ? { locked: true } : {}),
});

/** A study's preview, as its index row shows it. */
export const previewOf = (study: CaseStudy): IndexPreview => previewOfItem(itemOf(study));
