import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect } from "storybook/test";
import { BeforeAfter } from "@/components/blocks/BeforeAfter";
import { Embed } from "@/components/blocks/Embed";
import { EmptySlot } from "@/components/blocks/EmptySlot";
import { Image as ImageBlock } from "@/components/blocks/Image";
import { Video } from "@/components/blocks/Video";
import { NEW_BLOCKS } from "@/lib/puck/new-blocks";
import { sampleBeforeAfter } from "./fixtures";
import { caseStudyFrame } from "./frame";

// Each block as the picker adds it (lib/puck/new-blocks.ts): nothing uploaded, no link pasted.
const fresh = NEW_BLOCKS;

const meta = {
  title: "Blocks/EmptySlot",
  component: EmptySlot,
  decorators: [caseStudyFrame],
  parameters: { layout: "fullscreen" },
  args: { kind: "Image" },
} satisfies Meta<typeof EmptySlot>;

export default meta;
type Story = StoryObj<typeof meta>;

const slots = (root: HTMLElement) => [...root.querySelectorAll<HTMLElement>(".empty-slot")];
const ratio = (el: HTMLElement) => el.getBoundingClientRect().width / el.getBoundingClientRect().height;

// The four media blocks, new from the picker: one look, each named, and no file asked for.
export const AllFour: Story = {
  render: () => (
    <>
      <ImageBlock id="i" {...fresh.Image} />
      <Video {...fresh.Video} />
      <BeforeAfter id="b" {...fresh.BeforeAfter} />
      <Embed src="" title="" aspect={fresh.Embed.aspect} placement={fresh.Embed.placement} />
    </>
  ),
  play: async ({ canvasElement }) => {
    const all = slots(canvasElement);
    await expect(all.map((slot) => slot.querySelector("span")!.firstChild!.textContent)).toEqual(["Image", "Video", "Before / after", "Figma embed"]);
    await expect(canvasElement.querySelectorAll("img, iframe, input")).toHaveLength(0);
    for (const slot of all) {
      await expect(Math.abs(ratio(slot) - 16 / 9)).toBeLessThan(0.02);
      const [box, name] = [slot, slot.firstElementChild!].map((el) => el.getBoundingClientRect());
      await expect(Math.abs(box.left + box.width / 2 - (name.left + name.width / 2))).toBeLessThan(1);
    }
    // One fill for all four, which is not the ground's.
    const fills = new Set(all.map((slot) => getComputedStyle(slot).backgroundColor));
    await expect(fills.size).toBe(1);
    await expect([...fills][0]).not.toBe(getComputedStyle(document.documentElement).backgroundColor);
  },
};

// Beside each other on their own columns, as a row of placeholders is while a study is being laid out.
export const SideBySide: Story = {
  render: () => (
    <>
      <ImageBlock id="i" {...fresh.Image} placement={{ start: 1, span: 6 }} />
      <Video {...fresh.Video} placement={{ start: 7, span: 6 }} />
      <ImageBlock id="j" {...fresh.Image} placement={{ start: 1, span: 3 }} shape={0.75} caption="A caption written before its picture." />
      <Embed src="" title="" aspect={0.6} placement={{ start: 4, span: 3 }} />
    </>
  ),
  play: async ({ canvasElement }) => {
    const [, , tall, phone] = slots(canvasElement);
    // A shape set by the corner points, and an embed's own aspect, hold.
    await expect(Math.abs(ratio(tall) - 0.75)).toBeLessThan(0.02);
    await expect(Math.abs(ratio(phone) - 0.6)).toBeLessThan(0.02);
  },
};

// One of the two uploaded: still the slot, in the shape of the one that is there (3 by 2).
export const BeforeOnly: Story = {
  render: () => <BeforeAfter {...sampleBeforeAfter} after={fresh.BeforeAfter.after} />,
  play: async ({ canvasElement }) => {
    const { before } = sampleBeforeAfter;
    await expect(Math.abs(ratio(slots(canvasElement)[0]) - before.width / before.height)).toBeLessThan(0.02);
    await expect(canvasElement.querySelector(".ba-labels")).not.toBeNull();
  },
};
