import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { Button } from "@/components/Button";
import { GitHubGlyph } from "@/components/icons";
import { expectFocusRing } from "./focus-ring";

const meta = {
  title: "Button",
  component: Button,
  parameters: { layout: "padded" },
  args: { icon: <GitHubGlyph />, children: "View on GitHub" },
} satisfies Meta<typeof Button>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Hover: Story = { parameters: { harness: { hover: "button" } } };

export const Focus: Story = {
  play: async ({ canvas, userEvent }) => {
    await userEvent.tab();
    expectFocusRing(canvas.getByRole("button"));
  },
};
