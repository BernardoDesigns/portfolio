import { describe, expect, it } from "vitest";
import { getPublicCaseStudy } from "../../content/repo";
import { caseStudyDraftSchema, type BlockType } from "../../content/schema";
import { fromEditorData, toEditorData } from "../editor-data";
import { NEW_BLOCKS } from "../new-blocks";

describe("a block added from the picker", () => {
  // A study as the editor holds it, with one fresh block of every type after what was there.
  const study = getPublicCaseStudy("sample-field-notes")!;
  const editing = toEditorData(study);
  const fresh = (Object.keys(NEW_BLOCKS) as BlockType[]).map((type, n) => ({ type, props: { id: `new-${n}`, ...NEW_BLOCKS[type] } }));
  const saved = fromEditorData(study.slug, { ...editing, content: [...editing.content, ...fresh] });

  it("covers every block type", () => {
    expect(fresh).toHaveLength(10);
  });

  it("saves as a draft, every type of it", () => {
    const result = caseStudyDraftSchema.safeParse(saved);
    expect(result.error?.issues ?? []).toEqual([]);
  });

  it("comes back as an empty paragraph for rich text, not a missing doc", () => {
    const blocks = (saved as { content: { type: string; props: { id: string; doc?: unknown } }[] }).content;
    const added = blocks.find((b) => b.type === "RichText" && b.props.id.startsWith("new-"));
    expect(added?.props.doc).toEqual({ type: "doc", content: [{ type: "paragraph" }] });
  });
});
