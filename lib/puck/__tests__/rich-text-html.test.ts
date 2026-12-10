import { describe, expect, it } from "vitest";
import { loadAllCaseStudies } from "../../content/repo";
import { caseStudyDraftSchema, type CaseStudy } from "../../content/schema";
import { fromHtml, toHtml } from "../rich-text-html";

/** Whether a doc passes the schema, checked in the summary slot of a sample. */
function parseCaseStudyDoc(doc: unknown) {
  const sample = loadAllCaseStudies()[0];
  return caseStudyDraftSchema.safeParse({ ...sample, root: { props: { ...sample.root.props, summary: doc } } }).success;
}

/** Every rich text doc in the sample content: each RichText block, and each header summary. */
const docs = loadAllCaseStudies().flatMap((study: CaseStudy) => [
  [`${study.slug} summary`, study.root.props.summary] as const,
  ...study.content.flatMap((b) => (b.type === "RichText" ? [[`${study.slug} ${b.props.id}`, b.props.doc] as const] : [])),
]);

describe("rich text JSON <-> Puck's HTML", () => {
  it("has samples covering every node and mark the samples use", () => {
    const types = new Set(JSON.stringify(docs).match(/"type":"\w+"/g));
    for (const t of ["heading", "bulletList", "orderedList", "blockquote", "hardBreak", "bold"]) expect(types).toContain(`"type":"${t}"`);
  });

  it.each(docs)("%s survives JSON -> HTML -> JSON unchanged", (_, doc) => {
    expect(fromHtml(toHtml(doc))).toEqual(doc);
  });

  it("keeps italic, code and a link with only its href", () => {
    const doc = {
      type: "doc" as const,
      content: [
        {
          type: "paragraph" as const,
          content: [
            { type: "text" as const, text: "a", marks: [{ type: "italic" }] },
            { type: "text" as const, text: "b", marks: [{ type: "code" }] },
            { type: "text" as const, text: "c", marks: [{ type: "link", attrs: { href: "https://example.com" } }] },
          ],
        },
      ],
    };
    expect(toHtml(doc)).toBe('<p><em>a</em><code>b</code><a href="https://example.com">c</a></p>');
    expect(fromHtml(toHtml(doc))).toEqual(doc);
  });

  it("keeps only the href of a link typed or pasted in Puck", () => {
    const doc = fromHtml('<p><a href="https://example.com" target="_blank" rel="noopener nofollow" class="x" title="t">c</a></p>');
    expect(doc.content![0].content![0].marks).toEqual([{ type: "link", attrs: { href: "https://example.com" } }]);
  });

  it("drops a javascript: link, keeping its text", () => {
    const doc = fromHtml('<p><a href="javascript:alert(1)">c</a></p>');
    expect(JSON.stringify(doc)).not.toContain("javascript");
    expect(JSON.stringify(doc)).toContain('"text":"c"');
  });

  it("turns HTML the schema doesn't allow into nodes it does, keeping the text", () => {
    const doc = fromHtml("<h1>Top</h1><h5>Deep</h5><pre><code>x</code></pre><p><s>struck</s></p>");
    expect(parseCaseStudyDoc(doc)).toBe(true);
    expect(JSON.stringify(doc)).not.toMatch(/codeBlock|strike|"level":[156]/);
    for (const text of ["Top", "Deep", "x", "struck"]) expect(JSON.stringify(doc)).toContain(`"text":"${text}"`);
  });
});
