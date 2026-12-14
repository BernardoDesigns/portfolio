import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { SocialRow } from "@/components/SocialRow";
import { socialCounts } from "./fixtures";

const meta = {
  title: "SocialRow",
  component: SocialRow,
  parameters: { layout: "padded" },
  args: { entries: socialCounts.config },
} satisfies Meta<typeof SocialRow>;

export default meta;
type Story = StoryObj<typeof meta>;

// The site config's entries, in the config's order.
export const Default: Story = {};

export const Hover: Story = { parameters: { harness: { hover: "a" } } };

export const Focus: Story = {
  play: async ({ userEvent }) => {
    await userEvent.tab();
  },
};

export const OneItem: Story = { args: { entries: socialCounts.one } };

// The config's entries and a fixture X, which is not in the config.
export const ManyItems: Story = { args: { entries: socialCounts.many } };

// With no entries nothing renders, not an empty list.
export const Empty: Story = { args: { entries: socialCounts.zero } };
