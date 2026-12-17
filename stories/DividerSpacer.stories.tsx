import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { Divider } from "@/components/blocks/Divider";
import { SectionHeading } from "@/components/blocks/SectionHeading";
import { Spacer } from "@/components/blocks/Spacer";
import { sampleSectionHeading } from "./fixtures";
import { caseStudyFrame } from "./frame";

// Both blocks only show against their neighbors, so each story sets them between section headings: the least room a
// divider takes, then 48 and 96px; a spacer at 24, 48 and 96px.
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
      <Divider space={32} />
      <SectionHeading {...sampleSectionHeading} />
      <Divider space={48} />
      <SectionHeading {...sampleSectionHeading} />
      <Divider space={96} />
      <SectionHeading {...sampleSectionHeading} />
    </>
  ),
};

export const Spacers: Story = {
  render: () => (
    <>
      <SectionHeading {...sampleSectionHeading} />
      <Spacer height={24} />
      <SectionHeading {...sampleSectionHeading} />
      <Spacer height={48} />
      <SectionHeading {...sampleSectionHeading} />
      <Spacer height={96} />
      <SectionHeading {...sampleSectionHeading} />
    </>
  ),
};

// A divider on its own columns, 3 to 8, at the least room it takes and the most.
export const PlacedDividers: Story = {
  render: () => (
    <>
      <SectionHeading {...sampleSectionHeading} />
      <Divider space={32} placement={{ start: 3, span: 6 }} />
      <SectionHeading {...sampleSectionHeading} />
      <Divider space={240} placement={{ start: 3, span: 6 }} />
      <SectionHeading {...sampleSectionHeading} />
    </>
  ),
};
