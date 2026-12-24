import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { IndexList } from "@/components/IndexRow";
import { longestTitle, manyRows, shortestTitle } from "./fixtures";

const meta = {
  title: "IndexRow",
  component: IndexList,
  parameters: { layout: "padded" },
  args: { rows: manyRows.slice(1, 4) },
} satisfies Meta<typeof IndexList>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

// The harness moves a real pointer onto the first row (hover is not synthetic).
export const Hover: Story = { parameters: { harness: { hover: "a" } } };

// Tab puts keyboard focus on the first row: fill and 2px outline.
export const Focus: Story = {
  play: async ({ userEvent }) => {
    await userEvent.tab();
  },
};

export const LongestString: Story = { args: { rows: [longestTitle, shortestTitle] } };

// A locked study that is listed: its row, in its place, ends in the lock where the others have the arrow, and a screen
// reader hears "Password needed".
export const Locked: Story = { args: { rows: manyRows.slice(1, 4).map((row, i) => (i === 1 ? { ...row, locked: true } : row)) } };

export const OneItem: Story = { args: { rows: [shortestTitle] } };

export const ManyItems: Story = { args: { rows: manyRows } };

// With no rows the list renders nothing.
export const Empty: Story = { args: { rows: [] } };
