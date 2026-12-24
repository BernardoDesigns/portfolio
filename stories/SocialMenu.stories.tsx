import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { SiteNav } from "@/components/SiteNav";
import { SocialMenu } from "@/components/SocialMenu";

// Phones only: from 700px up the bar shows the icons and the plus is gone, so look at these in a phone's width.
const meta = {
  title: "SocialMenu",
  component: SocialMenu,
  parameters: { layout: "fullscreen" },
  render: () => <SiteNav />,
} satisfies Meta<typeof SocialMenu>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Closed: Story = {};

export const Open: Story = {
  play: async ({ canvas, userEvent }) => {
    const plus = canvas.queryByRole("button", { name: "Social links" });
    if (plus) await userEvent.click(plus);
  },
};
