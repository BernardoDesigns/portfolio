import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { Gallery } from "@/components/blocks/Gallery";
import { manyImages, sampleGallery } from "./fixtures";
import { caseStudyFrame } from "./frame";
import { expectImagesOnSeams, loadAllImages } from "./measure";

const meta = {
  title: "Blocks/Gallery",
  component: Gallery,
  decorators: [caseStudyFrame],
  parameters: { layout: "fullscreen" },
  args: sampleGallery,
  play: async ({ canvasElement }) => {
    await loadAllImages(canvasElement);
    expectImagesOnSeams(canvasElement.querySelector("main")!);
  },
} satisfies Meta<typeof Gallery>;

export default meta;
type Story = StoryObj<typeof meta>;

export const TwoColumns: Story = { args: { columns: 2, images: manyImages.slice(0, 4) } };

export const ThreeColumns: Story = { args: { columns: 3, images: manyImages.slice(0, 6) } };

export const FourColumns: Story = { args: { columns: 4, images: manyImages.slice(0, 8) } };

export const OneItem: Story = { args: { columns: 3, images: manyImages.slice(0, 1) } };

export const ManyItems: Story = { args: { columns: 4, images: manyImages } };
