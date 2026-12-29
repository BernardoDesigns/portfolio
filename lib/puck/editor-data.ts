import { CURRENT_SCHEMA_VERSION } from "../content/migrations";
import type { CaseStudy } from "../content/schema";
import { fromHtml, toHtml } from "./rich-text-html";

/** Puck's data shape: our case study without the fields Puck doesn't edit. Rich text slots hold HTML while editing. */
export type EditorData = Pick<CaseStudy, "root" | "content" | "zones">;

type Block = CaseStudy["content"][number];
type Convert = (value: never) => unknown;

// Not a list (a malformed save): passed through untouched, so the schema reports it instead of this throwing.
function mapBlocks(blocks: Block[], doc: Convert): Block[] {
  if (!Array.isArray(blocks)) return blocks;
  return blocks.map((b) => {
    if (b?.type !== "RichText") return b;
    return { ...b, props: { ...b.props, doc: doc(b.props?.doc as never) } };
  }) as Block[];
}

/** The blocks with one caption of their own, typed in place under them. A slide show's captions are its slides'. */
const CAPTIONED = new Set(["Image", "Video", "Embed"]);
type Captioned = { type?: string; props?: { caption?: unknown } };

/** Every block of `data` through `each`, the root's and the zones'. Not a list (a malformed save): left as it is. */
function eachBlock(data: EditorData, each: (block: Block) => Block): EditorData {
  const all = (blocks: Block[]) => (Array.isArray(blocks) ? blocks.map((b) => (b && typeof b === "object" ? each(b) : b)) : blocks);
  return { ...data, content: all(data.content), zones: Object.fromEntries(Object.entries(data.zones ?? {}).map(([name, blocks]) => [name, all(blocks)])) };
}

/** For the editor: a captioned block always holds its caption, empty when it has none, so its field is drawn. */
const withCaption = (block: Block) => {
  const b = block as Captioned;
  return CAPTIONED.has(b.type ?? "") && b.props && b.props.caption == null ? ({ ...block, props: { ...block.props, caption: "" } } as Block) : block;
};

/** Back from the editor: a caption is kept only when it says something. An empty one is no key at all, as before. */
const withoutEmptyCaption = (block: Block) => {
  const b = block as Captioned;
  if (!CAPTIONED.has(b.type ?? "") || typeof b.props?.caption !== "string") return block;
  const caption = b.props.caption.replace(/\s+/g, " ").trim();
  const { caption: _, ...rest } = block.props as { caption?: string };
  return { ...block, props: caption ? { ...rest, caption } : rest } as Block;
};

function mapDocs({ root, content, zones }: EditorData, doc: Convert): EditorData {
  const props = root?.props ?? ({} as CaseStudy["root"]["props"]);
  return {
    root: { props: { ...props, summary: doc(props.summary as never) as CaseStudy["root"]["props"]["summary"] } },
    content: mapBlocks(content, doc),
    zones: Object.fromEntries(Object.entries(zones ?? {}).map(([name, blocks]) => [name, mapBlocks(blocks, doc)])),
  };
}

/**
 * For the editor: every rich text doc as the HTML Puck's richtext field reads. The eyebrow's third label is always a
 * string here, empty when the study has none: Puck draws an inline field only where the key holds one. So is the caption
 * of an image, a video and an embed.
 */
export function toEditorData(study: CaseStudy): EditorData {
  const data = eachBlock(mapDocs(study, toHtml), withCaption);
  return { ...data, root: { props: { ...data.root.props, detail: data.root.props.detail ?? "" } } };
}

/**
 * Back from the editor, as a draft to validate. Rich text must come back as HTML: it's rebuilt through Tiptap, so a
 * stored doc always opens in the editor again. Anything else (a JSON doc sent straight to the action) is dropped and
 * the schema refuses the save. The rest is passed on for the draft schema to judge.
 */
export function fromEditorData(slug: string, data: unknown): unknown {
  const { root, content, zones } = (data ?? {}) as Partial<EditorData>;
  const html = (value: unknown) => (typeof value === "string" ? fromHtml(value) : undefined);
  const doc = eachBlock(mapDocs({ root: root!, content: content ?? [], zones: zones ?? {} }, html as Convert), withoutEmptyCaption);
  // The eyebrow's third label is kept only when it says something: an empty one is no key at all, as before it existed.
  const props = doc.root.props as { detail?: unknown };
  if (typeof props.detail === "string") {
    const detail = props.detail.replace(/\s+/g, " ").trim();
    if (detail) props.detail = detail;
    else delete props.detail;
  }
  return { schemaVersion: CURRENT_SCHEMA_VERSION, slug, updatedAt: new Date().toISOString(), ...doc };
}
