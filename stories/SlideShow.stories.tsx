import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, waitFor } from "storybook/test";
import { SlideShow } from "@/components/blocks/SlideShow";
import { mismatchedAfter, sampleBeforeAfter } from "./fixtures";
import { caseStudyFrame } from "./frame";
import { loadAllImages } from "./measure";

// Three of the sample files, the third of another shape: each is shown whole inside the first one's box.
const slides = [
  { image: sampleBeforeAfter.before, caption: "The old entry screen, as it shipped." },
  { image: sampleBeforeAfter.after, caption: "The new one. A longer caption runs to a second line here so the room under the block is the longest caption's and nothing below moves as the slides turn." },
  { image: mismatchedAfter },
];

const meta = {
  title: "Blocks/SlideShow",
  component: SlideShow,
  decorators: [caseStudyFrame],
  parameters: { layout: "fullscreen" },
  args: { slides },
} satisfies Meta<typeof SlideShow>;

export default meta;
type Story = StoryObj<typeof meta>;

const count = (root: HTMLElement) => root.querySelector(".slide-count")!.textContent;

// A mouse: two arrows centered under the image with the count between them, then the caption.
export const Arrows: Story = {
  play: async ({ canvasElement }) => {
    await loadAllImages(canvasElement);
    expect(count(canvasElement)).toBe("Image 1 /of 3");
    const nav = canvasElement.querySelector(".slide-nav")!.getBoundingClientRect();
    const view = canvasElement.querySelector(".slide-view")!.getBoundingClientRect();
    expect(Math.abs(nav.left + nav.width / 2 - (view.left + view.width / 2))).toBeLessThan(1);
    expect(canvasElement.querySelector(".slide-captions p[data-on]")).toHaveTextContent("The old entry screen, as it shipped.");
  },
};

// Next from the last image is the first again, and Previous from the first is the last.
export const Loops: Story = {
  play: async ({ canvasElement, userEvent }) => {
    await loadAllImages(canvasElement);
    const previous = canvasElement.querySelector<HTMLElement>(".slide-prev")!;
    const next = canvasElement.querySelector<HTMLElement>(".slide-next")!;
    await userEvent.click(previous);
    await waitFor(() => expect(count(canvasElement)).toBe("Image 3 /of 3"));
    await userEvent.click(next);
    await waitFor(() => expect(count(canvasElement)).toBe("Image 1 /of 3"));
  },
};

// No image has a caption: nothing is kept under the controls.
export const NoCaptions: Story = {
  args: { slides: slides.map(({ image }) => ({ image })) },
  play: async ({ canvasElement }) => {
    expect(canvasElement.querySelector(".slide-captions")).toBeNull();
  },
};

// A shape from the corner points: the box takes it and every image is still whole inside it.
export const Shaped: Story = { args: { shape: 2.4 } };

// Placed on columns 2 to 11.
export const Placed: Story = { args: { placement: { start: 2, span: 10 } } };
