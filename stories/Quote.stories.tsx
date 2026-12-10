import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { Quote } from "@/components/blocks/Quote";
import { sampleQuote, stress } from "./fixtures";
import { caseStudyFrame } from "./frame";
import { expectReadingLines } from "./measure";

const meta = {
  title: "Blocks/Quote",
  component: Quote,
  decorators: [caseStudyFrame],
  parameters: { layout: "fullscreen" },
  args: sampleQuote,
  play: async ({ canvasElement }) => {
    expectReadingLines(canvasElement);
  },
} satisfies Meta<typeof Quote>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

// 282 characters with 3 typed line breaks, and the longest attribution and role.
export const LongestString: Story = { args: { text: stress.quote, attribution: stress.attribution, role: stress.role } };

// No attribution and no role: no caption and no empty gap.
export const MissingOptionalFields: Story = { args: { attribution: undefined, role: undefined } };
