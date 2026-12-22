import type { RichTextDoc } from "@/lib/puck/rich-text";

/** What the home index shows of a study before it is opened: on a mouse in the window, on a phone in the dock. */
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
