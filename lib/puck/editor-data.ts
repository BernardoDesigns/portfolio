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

type Slides = { type?: string; props?: { slides?: unknown } };
type Run = { type?: string; text?: string; marks?: unknown[] };
type Line = { type?: string; content?: Run[] };

const escaped = (words: string) => words.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const isDoc = (value: unknown): value is { type: "doc"; content: Line[] } =>
  typeof value === "object" && value !== null && (value as { type?: unknown }).type === "doc" && Array.isArray((value as { content?: unknown }).content);

/**
 * A stored caption as the HTML its field reads (config.tsx, captionField): plain words as one paragraph, rich text as
 * it is. Anything else (a malformed save) is left for the schema to report.
 */
export function captionToHtml(caption: unknown): unknown {
  if (typeof caption === "string") return caption.trim() ? `<p>${escaped(caption)}</p>` : "";
  return isDoc(caption) ? toHtml(caption as never) : caption;
}

/**
 * The field's HTML back as a caption to store. No words: undefined. Words with no mark and no second line: the words,
 * a string, as every caption was before captions took marks, so a study only changes where a mark was made. Otherwise
 * rich text, without its empty lines. Not a string (a caption sent straight to the action): as it is, for the schema.
 */
export function captionFromHtml(html: unknown): unknown {
  if (typeof html !== "string") return html;
  const doc = fromHtml(html) as unknown as { type: "doc"; content: Line[] };
  const words = (line: Line) => (line.content ?? []).map((run) => (run.type === "hardBreak" ? " " : (run.text ?? ""))).join("");
  const lines = (doc.content ?? []).filter((line) => words(line).trim() !== "");
  if (lines.length === 0) return undefined;
  const plain = lines.length === 1 && lines[0].type === "paragraph" && (lines[0].content ?? []).every((run) => run.type === "text" && !run.marks?.length);
  // Ordinary spaces only: a non-breaking space he typed on purpose stays one.
  return plain ? words(lines[0]).replace(/[ \t\r\n]+/g, " ").replace(/^[ \t\r\n]+|[ \t\r\n]+$/g, "") : { ...doc, content: lines };
}

const eachSlide = (block: Block, caption: (value: unknown) => unknown, empty: unknown) => {
  const slides = (block as Slides).props?.slides;
  if ((block as Slides).type !== "SlideShow" || !Array.isArray(slides)) return block;
  // Only a slide that holds a caption: one without the key is left without it, as it was stored.
  const next = slides.map((slide) => (slide && typeof slide === "object" && "caption" in slide ? { ...slide, caption: caption((slide as { caption?: unknown }).caption) ?? empty } : slide));
  return { ...block, props: { ...block.props, slides: next } } as Block;
};

/**
 * For the editor: a captioned block always holds its caption, empty when it has none, so its field is drawn, and every
 * caption is the HTML its field reads. A slide's too.
 */
const withCaption = (block: Block) => {
  const b = block as Captioned;
  if (!CAPTIONED.has(b.type ?? "") || !b.props) return eachSlide(block, captionToHtml, "");
  return { ...block, props: { ...block.props, caption: b.props.caption == null ? "" : captionToHtml(b.props.caption) } } as Block;
};

/**
 * Back from the editor: a caption is kept only when it says something. An empty one is no key at all, as before; a
 * slide's empty one stays "", so its field is there the next time the study opens.
 */
const withoutEmptyCaption = (block: Block) => {
  const b = block as Captioned;
  if (!CAPTIONED.has(b.type ?? "")) return eachSlide(block, captionFromHtml, "");
  if (!b.props || !("caption" in b.props)) return block;
  const caption = captionFromHtml(b.props.caption);
  const { caption: _, ...rest } = block.props as { caption?: unknown };
  return { ...block, props: caption === undefined ? rest : { ...rest, caption } } as Block;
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
