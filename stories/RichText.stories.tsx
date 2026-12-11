import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect } from "storybook/test";
import { RichText } from "@/components/blocks/RichText";
import { SectionHeading } from "@/components/blocks/SectionHeading";
import { Quote } from "@/components/blocks/Quote";
import { emptyDoc, fullDoc, sampleQuote, sampleSectionHeading } from "./fixtures";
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
// 400 in body copy and 600 inside a strong or a blockquote.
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
    expect([quoted.fontStyle, quoted.fontWeight]).toEqual(["italic", "600"]);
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
      <Quote {...sampleQuote} />
    </>
  ),
};
