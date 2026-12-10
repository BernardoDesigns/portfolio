import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { SocialRow } from "@/components/SocialRow";
import { socialCounts } from "./fixtures";

const meta = {
  title: "SocialRow",
  component: SocialRow,
  parameters: { layout: "padded" },
  args: { entries: socialCounts.three },
} satisfies Meta<typeof SocialRow>;

export default meta;
type Story = StoryObj<typeof meta>;

// The site config's three entries, in the config's order.
export const Default: Story = {};

export const Hover: Story = { parameters: { harness: { hover: "a" } } };

export const Focus: Story = {
  play: async ({ userEvent }) => {
    await userEvent.tab();
  },
};

export const OneItem: Story = { args: { entries: socialCounts.one } };

// Four entries: the config's three and a fixture X, which is not in the config.
export const ManyItems: Story = { args: { entries: socialCounts.four } };

// With no entries nothing renders, not an empty list.
export const Empty: Story = { args: { entries: socialCounts.zero } };
