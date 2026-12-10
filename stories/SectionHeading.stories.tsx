import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { SectionHeading } from "@/components/blocks/SectionHeading";
import { sampleSectionHeading, stress } from "./fixtures";
import { caseStudyFrame } from "./frame";

const meta = {
  title: "Blocks/SectionHeading",
  component: SectionHeading,
  decorators: [caseStudyFrame],
  parameters: { layout: "fullscreen" },
  args: sampleSectionHeading,
} satisfies Meta<typeof SectionHeading>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const LongestString: Story = { args: { title: stress.title } };

// No eyebrow and no anchor: nothing in their place, and the slab is the top edge.
export const MissingOptionalFields: Story = { args: { eyebrow: undefined, anchor: undefined } };
