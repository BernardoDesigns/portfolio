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
