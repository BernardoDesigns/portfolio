import { generateHTML, generateJSON } from "@tiptap/html";
import Blockquote from "@tiptap/extension-blockquote";
import Bold from "@tiptap/extension-bold";
import Code from "@tiptap/extension-code";
import Document from "@tiptap/extension-document";
import HardBreak from "@tiptap/extension-hard-break";
import Heading from "@tiptap/extension-heading";
import Italic from "@tiptap/extension-italic";
import Link from "@tiptap/extension-link";
import { BulletList, ListItem, OrderedList } from "@tiptap/extension-list";
import Paragraph from "@tiptap/extension-paragraph";
import Text from "@tiptap/extension-text";
import type { RichTextDoc } from "./rich-text";

/**
 * Puck's richtext field speaks HTML; our content stays Tiptap JSON. These convert at the editor's edge, server side,
 * with exactly the nodes and marks the schema allows, so the editor can't produce anything a save would refuse.
 */
const extensions = [
  Document,
  Paragraph,
  Text,
  Heading.configure({ levels: [2, 3, 4] }),
  BulletList,
  OrderedList,
  ListItem,
  Blockquote,
  HardBreak,
  Bold,
  Italic,
  Code,
  // No target or rel: those would be new attrs that the stored JSON never had.
  Link.configure({ openOnClick: false, HTMLAttributes: { target: null, rel: null } }),
];

export const toHtml = (doc: RichTextDoc): string => generateHTML(doc, extensions);

/** Tiptap fills every attr it knows, with null or a default. Drop those so a round trip gives back the stored JSON. */
const DEFAULTS: Record<string, unknown> = { start: 1, type: null, target: null, rel: null, class: null, title: null };
function prune(node: Record<string, unknown>): Record<string, unknown> {
  const out = { ...node };
  if (out.attrs) {
    const attrs = Object.fromEntries(Object.entries(out.attrs as object).filter(([k, v]) => !(k in DEFAULTS && DEFAULTS[k] === v)));
    if (Object.keys(attrs).length) out.attrs = attrs;
    else delete out.attrs;
  }
  if (Array.isArray(out.content)) out.content = out.content.map(prune);
  if (Array.isArray(out.marks)) out.marks = out.marks.map(prune);
  return out;
}

export const fromHtml = (html: string): RichTextDoc => prune(generateJSON(html, extensions)) as RichTextDoc;
