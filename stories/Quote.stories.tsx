import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { Quote } from "@/components/blocks/Quote";
import { expect } from "storybook/test";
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

// One part alone: no stray comma, no gap.
export const AttributionOnly: Story = { args: { role: undefined } };

export const RoleOnly: Story = { args: { attribution: undefined } };

// Attribution and role as elements (what the editor's canvas hands the block), the longest values included.
// An element is rendered as given, so the ", " between the two comes from the block.
export const ElementValues: Story = {
  args: { text: stress.quote, attribution: <span>{stress.attribution}</span>, role: <span>{stress.role}</span> },
  play: async ({ canvasElement }) => {
    expectReadingLines(canvasElement);
    expect(canvasElement.querySelector("figcaption")).toHaveTextContent(`${stress.attribution}, ${stress.role}`);
    expect(canvasElement.querySelectorAll("figcaption span")).toHaveLength(2);
  },
};
