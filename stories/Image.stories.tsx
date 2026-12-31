import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect } from "storybook/test";
import { Image } from "@/components/blocks/Image";
import { sampleImage, stress } from "./fixtures";
import { expectFocusRing } from "./focus-ring";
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

// A site path, so the link stays in this tab. The image is the only thing inside the anchor, the caption stays outside.
const linked = { size: "wide", link: "/work/elsewhere" } as const;

export const Linked: Story = {
  args: linked,
  play: async ({ canvas, canvasElement }) => {
    await loadAllImages(canvasElement);
    const link = canvas.getByRole("link", { name: sampleImage.image.alt });
    await expect(link).toHaveAttribute("href", "/work/elsewhere");
    await expect(link).not.toHaveAttribute("target");
    await expect(link).not.toHaveAttribute("rel");
    await expect(link.querySelector("img")).not.toBeNull();
    await expect(link).not.toHaveTextContent(typeof sampleImage.caption === "string" ? sampleImage.caption : "");
    await expect(getComputedStyle(link).display).toBe("block");
    expectImagesOnSeams(canvasElement.querySelector("main")!);
  },
};

// The harness puts a real pointer on the link: a 2px Ink outline flush on the image's edge, and the figure does not move.
export const Hover: Story = {
  args: linked,
  parameters: { harness: { hover: ".block-image a" } },
};

// Tab lands on the link once, and the site's ring stands 2px off the image.
export const Focus: Story = {
  args: linked,
  play: async ({ canvas, canvasElement, userEvent }) => {
    await document.fonts.ready;
    await expect(canvasElement.querySelectorAll("a[href]")).toHaveLength(1);
    await userEvent.tab();
    const link = canvas.getByRole("link", { name: sampleImage.image.alt });
    expectFocusRing(link);
    await expect(getComputedStyle(link).outlineOffset).toBe("2px");
  },
};

// Pointer and keyboard together: the ring's offset wins, so the outline reads as the ring and not as the hover.
export const HoverAndFocus: Story = {
  args: linked,
  parameters: { harness: { hover: ".block-image a" } },
  play: async ({ canvas, userEvent }) => {
    await document.fonts.ready;
    await userEvent.tab();
    const link = canvas.getByRole("link", { name: sampleImage.image.alt });
    expectFocusRing(link);
    await expect(getComputedStyle(link).outlineOffset).toBe("2px");
  },
};

// Opens in a new tab, and the figure is the same as the same-tab one.
export const LinkedWebAddress: Story = {
  args: { ...linked, link: "https://example.com/" },
  play: async ({ canvas }) => {
    const link = canvas.getByRole("link", { name: sampleImage.image.alt });
    await expect(link).toHaveAttribute("target", "_blank");
    await expect(link).toHaveAttribute("rel", "noreferrer");
  },
};

// The editor canvas renders the same block with no anchor, so a click selects it.
export const OnTheEditorCanvas: Story = {
  args: { ...linked, puck: { isEditing: true } },
  play: async ({ canvas, canvasElement }) => {
    await expect(canvas.queryByRole("link")).toBeNull();
    await expect(canvasElement.querySelector("a")).toBeNull();
  },
};
