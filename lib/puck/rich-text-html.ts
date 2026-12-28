import { generateHTML, generateJSON } from "@tiptap/html";
import { prune, RICH_EXTENSIONS as extensions } from "./rich-extensions";
import type { RichTextDoc } from "./rich-text";

/**
 * Puck's richtext field speaks HTML; our content stays Tiptap JSON. These convert at the editor's edge, server side,
 * with exactly the nodes and marks the schema allows, so the editor can't produce anything a save would refuse.
 */
export const toHtml = (doc: RichTextDoc): string => generateHTML(doc, extensions);

export const fromHtml = (html: string): RichTextDoc => prune(generateJSON(html, extensions)) as RichTextDoc;
