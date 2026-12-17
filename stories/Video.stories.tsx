import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, waitFor } from "storybook/test";
import { LoopFigure, Video } from "@/components/blocks/Video";
import { loopVideo, sampleVideo, stress, uploadedPoster } from "./fixtures";
import { expectFocusRing } from "./focus-ring";
import { caseStudyFrame } from "./frame";
import { expectCornerButton, expectSpansColumns, loadAllImages } from "./measure";

const meta = {
  title: "Blocks/Video",
  component: Video,
  decorators: [caseStudyFrame],
  parameters: { layout: "fullscreen" },
  args: sampleVideo,
  // Criterion 2: the box spans all 12 columns, both edges on seams, at whatever width the frame has.
  play: async ({ canvasElement }) => {
    await loadAllImages(canvasElement);
    expectSpansColumns(canvasElement.querySelector("main")!, ".video-box");
  },
} satisfies Meta<typeof Video>;

export default meta;
type Story = StoryObj<typeof meta>;

// A loop at rest, one state at a time. The figure is drawn from its parts, so no observer or input decides the state.
const loop = (started: boolean, playing: boolean, reduced = false): Story => ({
  render: () => (
    <LoopFigure {...loopVideo} reduced={reduced} started={started} state={{ playing, pausedByPerson: started && !playing }} />
  ),
});

// The player facade: the poster and a Play button whose hit area is the whole poster.
export const Default: Story = {};

// An uploaded poster, whole and then in a box pulled to a shape of its own: the button keeps its corner.
export const UploadedPoster: Story = { args: { poster: uploadedPoster }, play: ({ canvasElement }) => expectCornerButton(canvasElement, ".video-box") };
export const UploadedPosterShaped: Story = { args: { poster: uploadedPoster, shape: 1.2 }, play: ({ canvasElement }) => expectCornerButton(canvasElement, ".video-box") };

// The harness moves a real pointer onto the poster: the button trades colors, since the whole poster is its hit area.
export const Hover: Story = { parameters: { harness: { hover: ".video-box" } } };

export const Focus: Story = {
  play: async ({ canvas, userEvent }) => {
    await userEvent.tab();
    expectFocusRing(canvas.getByRole("button", { name: "Play video" }));
  },
};

// Criteria 1 and 6: Play swaps the player in over the poster. The box does not change height (0px, at every width the
// harness renders) and focus lands on the iframe.
export const PlayKeepsTheBox: Story = {
  play: async ({ canvas, canvasElement, userEvent }) => {
    await loadAllImages(canvasElement);
    const box = canvasElement.querySelector(".video-box")!;
    const before = box.getBoundingClientRect().height;
    await userEvent.click(canvas.getByRole("button", { name: "Play video" }));
    const frame = await waitFor(() => {
      const found = canvasElement.querySelector("iframe");
      expect(found).not.toBeNull();
      return found!;
    });
    expect(box.getBoundingClientRect().height).toBe(before);
    expect(frame).toHaveFocus();
    expect(frame).toHaveAttribute("title", sampleVideo.caption);
    expect(canvasElement.querySelector(".video-box img")).not.toBeNull();
  },
};

export const LoopWaiting: Story = loop(false, false);

export const LoopPlaying: Story = loop(true, true);

export const LoopPaused: Story = loop(true, false);

// Under reduced motion a loop is the poster alone: no player and no toggle.
export const ReducedMotion: Story = {
  ...loop(false, false, true),
  play: async ({ canvasElement }) => {
    await loadAllImages(canvasElement);
    expect(canvasElement.querySelector("iframe")).toBeNull();
    expect(canvasElement.querySelector("button")).toBeNull();
  },
};

// The S5 stress caption, 140 characters.
export const LongestString: Story = { args: { caption: stress.caption } };

// No caption, so no figcaption and no gap under the box. The hash is absent in the sample too.
export const MissingOptionalFields: Story = { args: { caption: undefined, hash: undefined } };
