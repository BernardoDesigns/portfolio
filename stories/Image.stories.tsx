import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { Image } from "@/components/blocks/Image";
import { sampleImage, stress } from "./fixtures";
import { caseStudyFrame } from "./frame";
import { expectImagesOnSeams, loadAllImages } from "./measure";

const meta = {
  title: "Blocks/Image",
  component: Image,
  decorators: [caseStudyFrame],
  parameters: { layout: "fullscreen" },
  args: sampleImage,
  play: async ({ canvasElement }) => {
    await loadAllImages(canvasElement);
    expectImagesOnSeams(canvasElement.querySelector("main")!);
  },
} satisfies Meta<typeof Image>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Inline: Story = { args: { size: "inline" } };

export const Wide: Story = { args: { size: "wide" } };

export const Full: Story = { args: { size: "full" } };

export const LongestString: Story = { args: { size: "wide", caption: stress.caption } };

// No caption: the figure is the image alone.
export const MissingOptionalFields: Story = { args: { size: "wide", caption: undefined } };
