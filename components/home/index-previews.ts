import type { CaseStudy } from "@/lib/content/schema";
import type { RichTextDoc } from "@/lib/puck/rich-text";

/** What an index row shows of a study before it is opened, on home and at the end of a study: on a mouse in the window, on a phone in the dock. */
export type IndexPreview = { href: string; title: string; meta: string; summary: string };

type Node = { text?: string; type?: string; content?: Node[] };

/** A summary's words alone, on one line: marks dropped, a line break or a new paragraph read as a space. */
export function plainText(doc: RichTextDoc): string {
  const words = (node: Node): string =>
    node.type === "hardBreak" ? " " : (node.text ?? (node.content ?? []).map(words).join("") + (node.type === "paragraph" ? " " : ""));
  return words(doc as Node).replace(/\s+/g, " ").trim();
}

/** The mono line over a preview's title. An empty field leaves no stray dot. */
export const metaLine = (...fields: (string | number)[]) => fields.filter(Boolean).join(" · ");

/** A study's preview, as its index row shows it. */
export const previewOf = ({ slug, root: { props } }: CaseStudy): IndexPreview => ({
  href: `/work/${slug}`,
  title: props.title,
  meta: metaLine(props.client, props.role, props.year),
  summary: plainText(props.summary),
});
