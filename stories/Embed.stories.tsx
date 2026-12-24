import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect } from "storybook/test";
import { Embed } from "@/components/blocks/Embed";
import { widgetOf } from "@/lib/content/widgets";
import { sampleEmbed, sampleMake, stress } from "./fixtures";
import { caseStudyFrame } from "./frame";
import { expectCornerButton } from "./measure";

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
    await expect(canvas.getByText("Paste a Figma or widget link in Settings")).toBeVisible();
    await expect(canvasElement.querySelector("iframe")).toBeNull();
  },
};

export const LongestString: Story = { args: { caption: stress.caption } };

// Under 768px a published Make site opens in a new tab: the block is too small for it.
const phone = () => matchMedia("(max-width: 767px)").matches;

// A published Make site: the poster and its button, and nothing loaded from Figma until a press.
export const MakeRun: Story = {
  args: sampleMake,
  play: async ({ canvas, canvasElement }) => {
    await expect(canvasElement.querySelector("iframe")).toBeNull();
    if (phone()) {
      const link = canvas.getByRole("link", { name: "Open project" });
      await expect(link).toHaveAttribute("href", sampleMake.src);
      await expect(link).toHaveAttribute("target", "_blank");
      await expect(canvas.queryByRole("button")).toBeNull();
    } else {
      await expect(canvas.getByRole("button", { name: "Run it here" })).toBeVisible();
      await expect(canvas.queryByRole("link")).toBeNull();
    }
    const [box, poster] = [".embed-box", ".embed-box img"].map((part) => canvasElement.querySelector(part)!.getBoundingClientRect());
    await expect([poster.width, poster.height]).toEqual([box.width, box.height]);
    await expect(canvasElement.querySelector(".embed-box picture")).not.toBeNull();
    await expectCornerButton(canvasElement, ".embed-box");
  },
};

// Pressed, anywhere on the poster: it runs in place, over the poster, and focus goes with it.
export const MakeRunning: Story = {
  args: sampleMake,
  play: async ({ canvas, canvasElement, userEvent }) => {
    if (phone()) return;
    await userEvent.click(canvas.getByRole("button", { name: "Run it here" }));
    const frame = canvas.getByTitle("Scheduling concept");
    await expect(frame).toHaveFocus();
    await expect(canvas.queryByRole("button")).toBeNull();
    const box = canvasElement.querySelector(".embed-box")!.getBoundingClientRect();
    await expect([frame.offsetWidth, frame.offsetHeight]).toEqual([Math.round(box.width), Math.round(box.height)]);
  },
};

// A Make file that isn't published: Figma lets no other site frame it, so it opens there.
const file = { ...sampleMake, card: "open" as const, src: "https://www.figma.com/make/AbC123/Scheduling-concept", caption: "The working file, in Figma Make." };
export const MakeOpen: Story = {
  args: file,
  play: async ({ canvas, canvasElement }) => {
    await expectCornerButton(canvasElement, ".embed-box");
    const link = canvas.getByRole("link", { name: "Open in Figma Make" });
    await expect(link).toHaveAttribute("target", "_blank");
    await expect(link).toHaveAttribute("rel", "noreferrer");
  },
};

const corner: Story["play"] = ({ canvasElement }) => expectCornerButton(canvasElement, ".embed-box");
export const MakeRunNoPoster: Story = { args: { ...sampleMake, poster: undefined }, play: corner };
export const MakeOpenNoPoster: Story = { args: { ...file, poster: undefined }, play: corner };

// A trusted widget: no box, as tall as it says it is, locked to scripts alone. The widget itself is another site's, so
// this checks the frame the page gives it and nothing the widget draws.
export const Widget: Story = {
  args: { src: "", title: "", caption: "Ask the map, live.", widget: widgetOf("https://ask-the-map-theta.vercel.app/map/embed") },
  play: async ({ canvasElement }) => {
    const frame = canvasElement.querySelector("iframe")!;
    await expect(frame.getAttribute("sandbox")).toBe("allow-scripts");
    await expect(frame.hasAttribute("allow")).toBe(false);
    await expect(frame).toHaveAttribute("title", "Ask the map");
    const box = canvasElement.querySelector<HTMLElement>(".widget-box")!;
    await expect(getComputedStyle(box).backgroundImage).toBe("none");
    await expect(getComputedStyle(frame).borderTopWidth).toBe("0px");
  },
};
