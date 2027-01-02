import { applyFixes, textOf, valueOf, type Fix } from "../content/proofread";
import { captionToHtml, fromEditorData, type EditorData } from "./editor-data";
import { toHtml } from "./rich-text-html";

type Props = Record<string, unknown>;
type Block = { type?: string; props?: Props };

const squash = (words: string) => words.replace(/\s+/g, " ").trim();
/** A stored value as the editor's field holds it: rich text is HTML there. */
const rich = (value: unknown) => (typeof value === "string" ? value : toHtml(value as never));

/**
 * The page's data with the ticked fixes written, for Puck to take as one step (docs/specs/proofread-at-publish.md).
 * Only the fields a fix names are touched: every other prop of the page is the very value it was, so nothing he didn't
 * see in the list changes. refused: fixes that can't be placed in the page as it stands now; when there is one, nothing
 * is written at all. texts: what each written field then reads, to check the page took it before anything is sent.
 */
export function writeFixes(slug: string, data: EditorData, fixes: Fix[]): { data: EditorData; refused: string[]; texts: Record<string, string> } {
  const { values, refused } = applyFixes(fromEditorData(slug, data), fixes);
  if (refused.length) return { data, refused, texts: {} };
  const texts = Object.fromEntries(Object.entries(values).map(([field, value]) => [field, textOf(value)]));
  let root = data.root;
  const setRoot = (key: string, value: unknown) => void (root = { ...root, props: { ...root.props, [key]: value } } as EditorData["root"]);
  if (typeof values.title === "string") setRoot("title", values.title);
  if (values.summary !== undefined) setRoot("summary", rich(values.summary));
  const content = (data.content as Block[]).map((block) => {
    const id = block?.props?.id;
    if (typeof id !== "string" || !block.props) return block;
    let props = block.props;
    const set = (key: string, value: unknown) => void (props = { ...props, [key]: value });
    for (const key of ["title", "eyebrow"] as const) if (typeof values[`${id}:${key}`] === "string") set(key, values[`${id}:${key}`]);
    if (values[`${id}:doc`] !== undefined) set("doc", rich(values[`${id}:doc`]));
    if (values[`${id}:caption`] !== undefined) set("caption", captionToHtml(values[`${id}:caption`]));
    if (Array.isArray(props.slides) && props.slides.some((_, n) => values[`${id}:slide:${n}`] !== undefined)) {
      set("slides", props.slides.map((slide, n) => (values[`${id}:slide:${n}`] === undefined ? slide : { ...(slide as object), caption: captionToHtml(values[`${id}:slide:${n}`]) })));
    }
    return props === block.props ? block : { ...block, props };
  });
  return { data: { ...data, root, content: content as EditorData["content"] }, refused: [], texts };
}

/** Whether the page now reads, in every fixed field, what the fixes made of it. Spaces are not compared. */
export function fixesHeld(slug: string, data: unknown, texts: Record<string, string>): string[] {
  const doc = fromEditorData(slug, data);
  return Object.entries(texts).filter(([field, text]) => squash(textOf(valueOf(doc, field))) !== squash(text)).map(([field]) => field);
}
