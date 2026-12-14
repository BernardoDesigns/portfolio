import { Editor } from "@tiptap/core";
import Blockquote from "@tiptap/extension-blockquote";
import Document from "@tiptap/extension-document";
import Paragraph from "@tiptap/extension-paragraph";
import Text from "@tiptap/extension-text";
import { useEffect, useRef } from "react";
import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect } from "storybook/test";
import { RichText } from "@/components/blocks/RichText";
import { applyMark } from "@/lib/puck/text-mode";
import { SectionHeading } from "@/components/blocks/SectionHeading";
import { emptyDoc, fullDoc, sampleSectionHeading } from "./fixtures";
import { expectFocusRing } from "./focus-ring";
import { caseStudyFrame } from "./frame";
import { expectReadingLines } from "./measure";

const meta = {
  title: "Blocks/RichText",
  component: RichText,
  decorators: [caseStudyFrame],
  parameters: { layout: "fullscreen" },
  args: { doc: fullDoc },
} satisfies Meta<typeof RichText>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvasElement }) => {
    expectReadingLines(canvasElement);
  },
};

// Both marks side by side: strong is 600 upright, and em is the Archivo Italic file at the weight around it,
// 400 in body copy and 600 inside a strong. A quote is italic 400, so emphasis inside it goes upright.
export const Marks: Story = {
  play: async ({ canvasElement }) => {
    await document.fonts.ready;
    const strong = getComputedStyle(canvasElement.querySelector("p > strong")!);
    const em = getComputedStyle(canvasElement.querySelector("p > em")!);
    const both = getComputedStyle(canvasElement.querySelector("em strong, strong em")!);
    expect([strong.fontStyle, strong.fontWeight]).toEqual(["normal", "600"]);
    expect([em.fontStyle, em.fontWeight]).toEqual(["italic", "400"]);
    expect([both.fontStyle, both.fontWeight]).toEqual(["italic", "600"]);
    const quoted = getComputedStyle(canvasElement.querySelector("blockquote em")!);
    expect([quoted.fontStyle, quoted.fontWeight]).toEqual(["normal", "400"]);
    expect(em.fontFamily).not.toBe(strong.fontFamily);
    expect(em.fontSynthesisStyle).toBe("none");
    expect([...document.fonts].some((face) => face.style === "italic" && face.status === "loaded")).toBe(true);
  },
};

// The harness moves a real pointer onto the link: the underline goes from 1px to 2px, with no transition.
export const Hover: Story = { parameters: { harness: { hover: "a" } } };

// Tab puts keyboard focus on the link: the global 2px outline.
export const Focus: Story = {
  play: async ({ canvas, userEvent }) => {
    await userEvent.tab();
    expectFocusRing(canvas.getByRole("link"));
    expect(getComputedStyle(canvas.getByRole("link")).textDecorationThickness).toBe("1px");
  },
};

// An empty doc renders nothing, so the blocks around it keep one gap between them.
export const Empty: Story = {
  args: { doc: emptyDoc },
  render: (args) => (
    <>
      <SectionHeading {...sampleSectionHeading} />
      <RichText {...args} />
      <SectionHeading {...sampleSectionHeading} />
    </>
  ),
};

const words = (value: string) => ({ type: "text" as const, text: value });
const line = (value: string) => ({ type: "paragraph" as const, content: [words(value)] });

// Board 35: a 3px rule on the paragraphs' seam, no mark, the text half a column in at every width, and an optional mono
// attribution, the quote's last paragraph when it has two or more, on the text's edge.
export const Quote: Story = {
  args: {
    doc: {
      type: "doc",
      content: [
        line("Before designing anything I mapped the whole product. I screenshotted all 49 screens and traced them as the four journeys people actually take."),
        { type: "blockquote", content: [line("Content drove the template, with guardrails so the design never broke."), line("Attribution line, optional")] },
        line("Each business vertical needed its own clear place to live, so the navigation had to be simplified."),
        { type: "blockquote", content: [line("A quote with no attribution ends its rule on its last line.")] },
      ],
    },
  },
  play: async ({ canvasElement }) => {
    await document.fonts.ready;
    const root = canvasElement.querySelector(".rich-text")!;
    const before = root.querySelector(":scope > p")!.getBoundingClientRect();
    const [quote, bare] = [...root.querySelectorAll("blockquote")];
    const box = quote.getBoundingClientRect();
    const [said, by] = [...quote.querySelectorAll("p")];
    const style = getComputedStyle(quote);
    const column = root.getBoundingClientRect().width / (window.innerWidth >= 700 ? 8 : 12);
    // The rule sits on the paragraphs' seam, and the text starts half a column from it.
    expect(Math.abs(box.left - before.left)).toBeLessThan(1);
    expect([style.borderLeftWidth, style.borderLeftStyle]).toEqual(["3px", "solid"]);
    expect(Math.abs(said.getBoundingClientRect().left - box.left - column / 2)).toBeLessThan(1);
    expect(Math.abs(by.getBoundingClientRect().left - said.getBoundingClientRect().left)).toBeLessThan(1);
    // Archivo Italic 400, no quotation mark; the attribution is mono, upright and inside the rule.
    const type = getComputedStyle(said);
    expect([type.fontStyle, type.fontWeight, type.lineHeight]).toEqual(["italic", "400", `${parseFloat(type.fontSize) * 1.3}px`]);
    const mono = document.createElement("span");
    mono.style.fontFamily = "var(--font-mono)";
    root.append(mono);
    expect(getComputedStyle(by).fontFamily).toBe(getComputedStyle(mono).fontFamily);
    mono.remove();
    expect(getComputedStyle(by).fontStyle).toBe("normal");
    expect(by.getBoundingClientRect().bottom).toBeLessThanOrEqual(box.bottom + 0.5);
    expect(quote.textContent).not.toMatch(/[“”"]/);
    expect(getComputedStyle(bare.querySelector("p")!).fontStyle).toBe("italic");
  },
};



// The editor canvas: Puck mounts a TipTap editor in its own .rich-text inside ours. The play puts the caret in a paragraph
// and presses Quote as the toolbar does. That Puck's own quote rule loses to ours is pinned in tests/site/reading-type.test.ts,
// since only lib/puck may import Puck.
function LiveText() {
  const host = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const editor = new Editor({
      element: host.current!,
      extensions: [Document, Paragraph, Text, Blockquote],
      content: "<p>Before designing anything I mapped the whole product, all 49 screens.</p><p>Content drove the template, with guardrails so the design never broke.</p><p>Each business vertical needed its own clear place to live.</p>",
    });
    (window as unknown as { liveText: Editor }).liveText = editor;
    return () => editor.destroy();
  }, []);
  return (
    <div className="rich-text">
      <div className="rich-text" ref={host} />
    </div>
  );
}

export const QuoteWhileEditing: Story = {
  render: () => <LiveText />,
  play: async ({ canvasElement }) => {
    await document.fonts.ready;
    const editor = (window as unknown as { liveText: Editor }).liveText;
    const second = editor.state.doc.child(0).nodeSize + 1;
    editor.commands.setTextSelection(second);
    applyMark(editor, "quote");
    const root = canvasElement.querySelector(".tiptap.ProseMirror")!;
    const quote = root.querySelector(":scope > blockquote")!;
    const before = root.querySelector(":scope > p")!.getBoundingClientRect();
    const said = quote.querySelector("p")!;
    const style = getComputedStyle(quote);
    const column = root.getBoundingClientRect().width / (window.innerWidth >= 700 ? 8 : 12);
    expect([style.borderLeftWidth, style.borderLeftStyle, style.paddingRight]).toEqual(["3px", "solid", "0px"]);
    expect(Math.abs(quote.getBoundingClientRect().left - before.left)).toBeLessThan(1);
    expect(Math.abs(said.getBoundingClientRect().left - quote.getBoundingClientRect().left - column / 2)).toBeLessThan(1);
    expect([getComputedStyle(said).fontStyle, getComputedStyle(said).fontWeight]).toEqual(["italic", "400"]);
  },
};
