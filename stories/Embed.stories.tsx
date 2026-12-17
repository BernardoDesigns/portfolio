import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect } from "storybook/test";
import { Embed } from "@/components/blocks/Embed";
import { sampleEmbed, stress } from "./fixtures";
import { caseStudyFrame } from "./frame";

const meta = {
  title: "Blocks/Embed",
  component: Embed,
  decorators: [caseStudyFrame],
  parameters: { layout: "fullscreen" },
  args: { ...sampleEmbed, placement: { start: 2, span: 10 } },
} satisfies Meta<typeof Embed>;

export default meta;
type Story = StoryObj<typeof meta>;

// The prototype fills the box, whatever the box's shape: Figma scales it to fit inside.
export const Default: Story = {
  play: async ({ canvasElement }) => {
    const [box, frame] = [".embed-box", "iframe"].map((part) => canvasElement.querySelector(part)!.getBoundingClientRect());
    await expect(Math.abs(box.width / box.height - 16 / 9)).toBeLessThan(0.02);
    await expect([frame.width, frame.height]).toEqual([box.width, box.height]);
  },
};

// Set tall and narrow, as a phone prototype wants.
export const Tall: Story = { args: { aspect: 0.6, placement: { start: 5, span: 4 } } };

// No link yet: the slot, which only the editor shows.
export const Empty: Story = {
  args: { src: "", title: "", caption: undefined },
  play: async ({ canvas, canvasElement }) => {
    await expect(canvas.getByText("Paste a Figma link in Settings")).toBeVisible();
    await expect(canvasElement.querySelector("iframe")).toBeNull();
  },
};

export const LongestString: Story = { args: { caption: stress.caption } };
