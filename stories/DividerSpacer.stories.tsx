import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { Divider } from "@/components/blocks/Divider";
import { Quote } from "@/components/blocks/Quote";
import { Spacer } from "@/components/blocks/Spacer";
import { sampleDivider, sampleQuote, sampleSpacer } from "./fixtures";
import { caseStudyFrame } from "./frame";

// Both blocks only show against their neighbors, so each story sets all three sizes between quotes.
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
      <Quote {...sampleQuote} />
      <Divider {...sampleDivider} size="sm" />
      <Quote {...sampleQuote} />
      <Divider {...sampleDivider} size="md" />
      <Quote {...sampleQuote} />
      <Divider {...sampleDivider} size="lg" />
      <Quote {...sampleQuote} />
    </>
  ),
};

export const Spacers: Story = {
  render: () => (
    <>
      <Quote {...sampleQuote} />
      <Spacer {...sampleSpacer} size="sm" />
      <Quote {...sampleQuote} />
      <Spacer {...sampleSpacer} size="md" />
      <Quote {...sampleQuote} />
      <Spacer {...sampleSpacer} size="lg" />
      <Quote {...sampleQuote} />
    </>
  ),
};
