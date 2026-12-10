import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { GitHubGlyph } from "@/components/icons";
import { IconLink } from "@/components/IconLink";
import { expectFocusRing } from "./focus-ring";

const meta = {
  title: "IconLink",
  component: IconLink,
  parameters: { layout: "padded" },
  args: { icon: <GitHubGlyph />, label: "GitHub", href: "https://github.com/BernardoDesigns" },
} satisfies Meta<typeof IconLink>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Hover: Story = { parameters: { harness: { hover: "a" } } };

export const Focus: Story = {
  play: async ({ canvas, userEvent }) => {
    await userEvent.tab();
    expectFocusRing(canvas.getByRole("link", { name: "GitHub" }));
  },
};
