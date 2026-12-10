import { CURRENT_SCHEMA_VERSION } from "../content/migrations";
import type { CaseStudy } from "../content/schema";
import { fromHtml, toHtml } from "./rich-text-html";

/** Puck's data shape: our case study without the fields Puck doesn't edit. Rich text slots hold HTML while editing. */
export type EditorData = Pick<CaseStudy, "root" | "content" | "zones">;

type Block = CaseStudy["content"][number];
// Not a list (a malformed save): passed through untouched, so the schema reports it instead of this throwing.
const mapBlocks = (blocks: Block[], doc: (value: never) => unknown) =>
  !Array.isArray(blocks) ? blocks : blocks.map((b) => (b.type === "RichText" ? { ...b, props: { ...b.props, doc: doc(b.props.doc as never) } } : b)) as Block[];

function mapDocs({ root, content, zones }: EditorData, doc: (value: never) => unknown): EditorData {
  return {
    root: { props: { ...root.props, summary: doc(root.props.summary as never) as CaseStudy["root"]["props"]["summary"] } },
    content: mapBlocks(content, doc),
    zones: Object.fromEntries(Object.entries(zones ?? {}).map(([name, blocks]) => [name, mapBlocks(blocks, doc)])),
  };
}

/** For the editor: every rich text doc as the HTML Puck's richtext field reads. */
export const toEditorData = (study: CaseStudy): EditorData => mapDocs(study, toHtml);

/**
 * Back from the editor, as a draft to validate. The HTML goes back to Tiptap JSON; anything else Puck hands over is
 * passed on for the draft schema to judge, so this never trusts the client's shape.
 */
export function fromEditorData(slug: string, data: unknown): unknown {
  const { root, content, zones } = (data ?? {}) as Partial<EditorData>;
  const html = (value: unknown) => (typeof value === "string" ? fromHtml(value) : value);
  const doc = mapDocs({ root: root ?? { props: {} as never }, content: content ?? [], zones: zones ?? {} }, html as never);
  return { schemaVersion: CURRENT_SCHEMA_VERSION, slug, updatedAt: new Date().toISOString(), ...doc };
}
