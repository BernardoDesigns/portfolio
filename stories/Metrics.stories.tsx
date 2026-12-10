import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { Metrics } from "@/components/blocks/Metrics";
import { manyMetrics, sampleMetrics } from "./fixtures";
import { caseStudyFrame } from "./frame";

const meta = {
  title: "Blocks/Metrics",
  component: Metrics,
  decorators: [caseStudyFrame],
  parameters: { layout: "fullscreen" },
  args: sampleMetrics,
} satisfies Meta<typeof Metrics>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

// The longest value and label next to the shortest value, so mixed widths show.
export const LongestString: Story = { args: { items: manyMetrics.slice(0, 2) } };

export const OneItem: Story = { args: { items: manyMetrics.slice(1, 2) } };

export const ManyItems: Story = { args: { items: manyMetrics } };
