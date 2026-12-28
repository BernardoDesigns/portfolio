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
 * string here, empty when the study has none: Puck draws an inline field only where the key holds one.
 */
export function toEditorData(study: CaseStudy): EditorData {
  const data = mapDocs(study, toHtml);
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
  const doc = mapDocs({ root: root!, content: content ?? [], zones: zones ?? {} }, html as Convert);
  // The eyebrow's third label is kept only when it says something: an empty one is no key at all, as before it existed.
  const props = doc.root.props as { detail?: unknown };
  if (typeof props.detail === "string") {
    const detail = props.detail.replace(/\s+/g, " ").trim();
    if (detail) props.detail = detail;
    else delete props.detail;
  }
  return { schemaVersion: CURRENT_SCHEMA_VERSION, slug, updatedAt: new Date().toISOString(), ...doc };
}
