import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { Divider } from "@/components/blocks/Divider";
import { SectionHeading } from "@/components/blocks/SectionHeading";
import { Spacer } from "@/components/blocks/Spacer";
import { sampleDivider, sampleSectionHeading, sampleSpacer } from "./fixtures";
import { caseStudyFrame } from "./frame";

// Both blocks only show against their neighbors, so each story sets all three sizes between section headings.
const meta = {
  title: "Blocks/DividerSpacer",
  decorators: [caseStudyFrame],
  parameters: { layout: "fullscreen" },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

export const Dividers: Story = {
  render: () => (
    <>
      <SectionHeading {...sampleSectionHeading} />
      <Divider {...sampleDivider} size="sm" />
      <SectionHeading {...sampleSectionHeading} />
      <Divider {...sampleDivider} size="md" />
      <SectionHeading {...sampleSectionHeading} />
      <Divider {...sampleDivider} size="lg" />
      <SectionHeading {...sampleSectionHeading} />
    </>
  ),
};

export const Spacers: Story = {
  render: () => (
    <>
      <SectionHeading {...sampleSectionHeading} />
      <Spacer {...sampleSpacer} size="sm" />
      <SectionHeading {...sampleSectionHeading} />
      <Spacer {...sampleSpacer} size="md" />
      <SectionHeading {...sampleSectionHeading} />
      <Spacer {...sampleSpacer} size="lg" />
      <SectionHeading {...sampleSectionHeading} />
    </>
  ),
};
