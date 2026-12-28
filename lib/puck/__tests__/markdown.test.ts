import { describe, expect, it } from "vitest";
import { getPublicCaseStudy } from "../../content/repo";
import { caseStudyDraftSchema } from "../../content/schema";
import { fromEditorData, toEditorData } from "../editor-data";
import { looksLikeMarkdown, markdownToHtml, markdownToPlain } from "../markdown";
import { fromHtml } from "../rich-text-html";

// Bernardo, Dec 28, 2026: his case study scripts are Markdown, and a paste must land formatted, with no mark to delete.
describe("Markdown pasted into the editor", () => {
  it("knows Markdown from prose", () => {
    for (const text of ["# Title", "## The problem", "- one\n- two", "1. first", "> quoted", "some **bold** words", "an *aside* here", "a _word_ set off", "run `npm test`", "[here](https://example.com)", "```\ncode\n```"]) {
      expect(looksLikeMarkdown(text), text).toBe(true);
    }
    for (const text of ["Just prose. Nothing more.", "5 * 3 * 2 is 30", "snake_case_name and file_name.ts", "Costs $5 - $10", "a line\nand another", "#hashtag", "2026. A year."]) {
      expect(looksLikeMarkdown(text), text).toBe(false);
    }
  });

  it("turns headings into the three the page has: # and ## are h2, ### is h3, deeper is h4", () => {
    expect(markdownToHtml("# One\n## Two\n### Three\n#### Four\n###### Six ##")).toBe("<h2>One</h2><h2>Two</h2><h3>Three</h3><h4>Four</h4><h4>Six</h4>");
  });

  it("joins a paragraph's wrapped lines, parts paragraphs at a blank line, and breaks a line at two spaces or a backslash", () => {
    expect(markdownToHtml("one\ntwo\n\nthree")).toBe("<p>one two</p><p>three</p>");
    expect(markdownToHtml("one  \ntwo\\\nthree")).toBe("<p>one<br>two<br>three</p>");
  });

  it("sets bold, italic, code and links, and leaves a lone star, a snake_case word and an escaped mark alone", () => {
    expect(markdownToHtml("**b** __b__ *i* _i_ ***both*** `c`")).toBe("<p><strong>b</strong> <strong>b</strong> <em>i</em> <em>i</em> <strong><em>both</em></strong> <code>c</code></p>");
    expect(markdownToHtml("5 * 3 * 2, snake_case_name, \\*not\\*, **a `*b*` c**")).toBe("<p>5 * 3 * 2, snake_case_name, *not*, <strong>a <code>*b*</code> c</strong></p>");
    expect(markdownToHtml('[site](https://example.com/a?b=1&c=2 "Title") and <https://example.com>')).toBe('<p><a href="https://example.com/a?b=1&amp;c=2">site</a> and <a href="https://example.com">https://example.com</a></p>');
  });

  it("keeps only an address the page would keep, and never passes HTML through", () => {
    expect(markdownToHtml("[x](javascript:alert) and <script>alert(1)</script> & more")).toBe("<p>x and &lt;script&gt;alert(1)&lt;/script&gt; &amp; more</p>");
  });

  it("builds lists and quotes, with a line that has no mark going on with the item above it", () => {
    expect(markdownToHtml("- one\n- two\n  more\n* three")).toBe("<ul><li><p>one</p></li><li><p>two more</p></li><li><p>three</p></li></ul>");
    expect(markdownToHtml("1. first\n2) second\n\n- other")).toBe("<ol><li><p>first</p></li><li><p>second</p></li></ol><ul><li><p>other</p></li></ul>");
    expect(markdownToHtml("> said\n> more\n>\n> again")).toBe("<blockquote><p>said more</p><p>again</p></blockquote>");
  });

  it("keeps the words of what the page can't hold: a rule goes, a picture leaves its description, struck text and fenced code stay as text", () => {
    expect(markdownToHtml("above\n\n---\n\nbelow")).toBe("<p>above</p><p>below</p>");
    expect(markdownToHtml("![a chart](c.png) and ~~old~~")).toBe("<p>a chart and old</p>");
    expect(markdownToHtml("```ts\nconst a = 1 < 2;\n# not a heading\n```")).toBe("<p><code>const a = 1 &lt; 2;</code></p><p><code># not a heading</code></p>");
  });

  it("gives a plain field the words alone, on one line", () => {
    expect(markdownToPlain("## Six seats, **one** job each")).toBe("Six seats, one job each");
    expect(markdownToPlain("- [link](https://example.com) and `code`\n- _two_")).toBe("link and code two");
  });

  it("makes only what a study can store: the pasted HTML saves as a draft", () => {
    const study = getPublicCaseStudy("sample-field-notes")!;
    const editing = toEditorData(study);
    const html = markdownToHtml("# Title\n\nSome **bold** and a [link](https://example.com).\n\n- one\n- two\n\n1. first\n\n> quoted\n\n### Small\n\n`code`  \nnext");
    expect(fromHtml(html).content.map((node) => node.type)).toEqual(["heading", "paragraph", "bulletList", "orderedList", "blockquote", "heading", "paragraph"]);
    const saved = fromEditorData(study.slug, { ...editing, root: { props: { ...editing.root.props, summary: html } } });
    expect(caseStudyDraftSchema.safeParse(saved).error?.issues ?? []).toEqual([]);
  });
});

// Bernardo, Dec 28, 2026: the eyebrow's third label is back, and is not drawn while it is empty.
describe("the eyebrow's third label, to and from the editor", () => {
  const study = getPublicCaseStudy("sample-field-notes")!;

  it("is always a string in the editor, so its field is drawn to type into", () => {
    expect(study.root.props.detail).toBeUndefined();
    expect(toEditorData(study).root.props.detail).toBe("");
  });

  it("is saved only when it says something, trimmed to one line", () => {
    const editing = toEditorData(study);
    const save = (detail: string) => (fromEditorData(study.slug, { ...editing, root: { props: { ...editing.root.props, detail } } }) as { root: { props: Record<string, unknown> } }).root.props;
    expect("detail" in save("")).toBe(false);
    expect("detail" in save("   ")).toBe(false);
    expect(save("  2024  to 2026 ").detail).toBe("2024 to 2026");
    expect(caseStudyDraftSchema.safeParse(fromEditorData(study.slug, { ...editing, root: { props: { ...editing.root.props, detail: "Lead designer" } } })).error?.issues ?? []).toEqual([]);
  });
});

describe("Markdown paste, the Critic's finds", () => {
  it("leaves a link's address alone when it holds marks", () => {
    expect(markdownToHtml("[repo](https://github.com/a/b/blob/main/__init__.py)")).toBe('<p><a href="https://github.com/a/b/blob/main/__init__.py">repo</a></p>');
    expect(markdownToHtml("<https://example.com/*a*/b>")).toBe('<p><a href="https://example.com/*a*/b">https://example.com/*a*/b</a></p>');
    expect(markdownToHtml("[**bold** words](https://example.com/Foo_(bar))")).toBe('<p><a href="https://example.com/Foo_(bar)"><strong>bold</strong> words</a></p>');
  });
  it("keeps a leading number in a one line plain field", () => {
    expect(markdownToPlain("1. Intro")).toBe("1. Intro");
    expect(markdownToPlain("## 3) *third* place")).toBe("3) third place");
  });
  it("drops blank lines of a fence and stray NULs", () => {
    expect(markdownToHtml("```\na\n\nb\n```")).toBe("<p><code>a</code></p><p><code>b</code></p>");
    expect(markdownToHtml("**a**\u00007\u0000")).toBe("<p><strong>a</strong>7</p>");
  });
});
