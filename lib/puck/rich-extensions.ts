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
import Underline from "@tiptap/extension-underline";

/**
 * A link ends where its words end: a letter typed right after one is plain text. Tiptap's link is "inclusive" while
 * autolink is on, so the caret at a link's end sat inside it, and the next place to type was one letter further on
 * (Bernardo, Dec 30, 2026: "Using the left and right arrows on my keyboard skips past the first character"). Typed
 * addresses still turn into links.
 */
export const EndingLink = Link.extend({
  inclusive() {
    return false;
  },
});

/**
 * The link of a caption's field. The field's hint is drawn by the stylesheet, which a screen reader does not read, so
 * the field is named here.
 */
export const CaptionLink = EndingLink.extend({
  onCreate() {
    this.editor.view.dom.setAttribute("aria-label", "Caption (optional)");
  },
});

/**
 * The nodes and marks the content schema allows, and nothing else: every rich text editor on the site is built from
 * this one list (Puck's field through its HTML, the home page's bio directly), so none can make what a save would refuse.
 */
export const RICH_EXTENSIONS = [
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
  // Bernardo, Dec 29, 2026: "add an underline icon to the text formatting menu".
  Underline,
  Code,
  // No target or rel in the HTML Puck shows: the stored link has only an href.
  EndingLink.configure({ openOnClick: false, HTMLAttributes: { target: null, rel: null } }),
];

/** Tiptap fills every attr it knows, with null or a default. Drop those so a round trip gives back the stored JSON. */
const DEFAULTS: Record<string, unknown> = { start: 1, type: null };
const isDefault = ([key, value]: [string, unknown]) => key in DEFAULTS && DEFAULTS[key] === value;

export function prune(node: Record<string, unknown>): Record<string, unknown> {
  const out = { ...node };
  // A link keeps its href and nothing else: target, rel, class or title typed or pasted in Puck are dropped.
  if (out.type === "link") out.attrs = { href: (out.attrs as { href?: unknown } | undefined)?.href };
  else if (out.attrs) {
    const attrs = Object.fromEntries(Object.entries(out.attrs as object).filter((entry) => !isDefault(entry)));
    if (Object.keys(attrs).length) out.attrs = attrs;
    else delete out.attrs;
  }
  if (Array.isArray(out.content)) out.content = out.content.map(prune);
  if (Array.isArray(out.marks)) out.marks = out.marks.map(prune);
  return out;
}
