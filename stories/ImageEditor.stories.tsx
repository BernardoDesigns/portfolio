import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, fireEvent, fn, waitFor } from "storybook/test";
import { ImageEditor } from "@/components/editor/ImageEditor";

// The editor fills the place its image has on the page. Under 700px wide it takes the screen, so the phone layout is these
// same stories at 375.
const meta = {
  title: "Editor/ImageEditor",
  component: ImageEditor,
  parameters: { layout: "fullscreen" },
  args: { src: "/media/gridspace-sift/c448997af99fb4d444aa241c.png", width: 2560, height: 1674, onDone: fn(), onCancel: fn() },
  decorators: [
    (Story) => (
      <div style={{ position: "relative", width: "min(800px, calc(100% - 48px))", aspectRatio: "2560 / 1674", margin: "48px 24px 120px" }}>
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof ImageEditor>;

export default meta;
type Story = StoryObj<typeof meta>;
type Canvas = Parameters<NonNullable<Story["play"]>>[0]["canvas"];

const CROP = { x: 0.15, y: 0.2, w: 0.6, h: 0.6 };
const LIGHT = { contrast: 20, warmth: 45, black: 15, exposure: -10 };
const phone = () => matchMedia("(max-width: 699px)").matches;
const ready = (canvas: Canvas) => waitFor(() => expect(canvas.getByTestId("container").querySelector("img")!.naturalWidth).toBeGreaterThan(0), { timeout: 8000 });
const box = (canvas: Canvas) => canvas.getByRole("group", { name: /^Crop, / });
const point = (canvas: Canvas, at: string) => box(canvas).querySelector(`[data-at="${at}"]`)!;

export const Crop: Story = {
  args: { recipe: { crop: CROP } },
  play: async ({ canvas }) => {
    await ready(canvas);
    await expect(canvas.getByRole("dialog", { name: "Edit image" })).toHaveFocus();
    await expect(box(canvas)).toHaveAccessibleName("Crop, 1536 by 1004 pixels");
  },
};

// Nothing changed yet: the box is the whole photo, Reset all is off, and Done hands over an empty recipe.
export const Untouched: Story = {
  play: async ({ canvas, userEvent, args }) => {
    await ready(canvas);
    await expect(canvas.getByRole("button", { name: "Reset all" })).toHaveAttribute("aria-disabled", "true");
    await userEvent.keyboard("{Enter}");
    await expect(args.onDone).toHaveBeenCalledWith({});
    await userEvent.keyboard("{Escape}");
    await expect(args.onCancel).toHaveBeenCalledTimes(1);
  },
};

// A corner held mid-drag: the thirds show, and the far corner stays where it was.
export const Dragging: Story = {
  args: { recipe: { crop: CROP } },
  play: async ({ canvas }) => {
    await ready(canvas);
    const before = box(canvas).getBoundingClientRect();
    const corner = point(canvas, "se");
    corner.setPointerCapture = () => {};
    const at = { pointerId: 1, clientX: before.right, clientY: before.bottom };
    await fireEvent.pointerDown(corner, at);
    await fireEvent.pointerMove(corner, { ...at, clientX: at.clientX - 40, clientY: at.clientY - 20 });
    const after = box(canvas).getBoundingClientRect();
    await expect(after.left).toBeCloseTo(before.left, 0);
    await expect(after.width).toBeCloseTo(before.width - 40, 0);
    await expect(after.height).toBeCloseTo(before.height - 20, 0);
    await expect(box(canvas)).toHaveAttribute("data-moving");
  },
};

export const Ratios: Story = {
  play: async ({ canvas, userEvent, args }) => {
    await ready(canvas);
    for (const [name, ratio] of [["16:9", 16 / 9], ["4:3", 4 / 3], ["1:1", 1]] as const) {
      await userEvent.click(canvas.getByRole("button", { name }));
      const { width, height } = box(canvas).getBoundingClientRect();
      await expect(width / height).toBeCloseTo(ratio, 1);
    }
    await userEvent.click(canvas.getByRole("button", { name: "Done" }));
    const { crop } = (args.onDone as ReturnType<typeof fn>).mock.calls[0][0];
    await expect((crop.w * 2560) / (crop.h * 1674)).toBeCloseTo(1, 3);
  },
};

// Turned and flipped: the photo stands in its place whole, and the box goes round with it.
export const TurnedAndFlipped: Story = {
  args: { recipe: { crop: CROP } },
  play: async ({ canvas, userEvent, args }) => {
    await ready(canvas);
    await userEvent.click(canvas.getByRole("button", { name: "Turn 90° clockwise" }));
    await userEvent.click(canvas.getByRole("button", { name: "Flip left to right" }));
    await userEvent.click(canvas.getByRole("button", { name: "Done" }));
    const out = (args.onDone as ReturnType<typeof fn>).mock.calls[0][0];
    await expect(out).toMatchObject({ rotate: 90, flip: true });
    for (const [key, value] of Object.entries({ x: 0.2, y: 0.15, w: 0.6, h: 0.6 })) await expect(out.crop[key]).toBeCloseTo(value, 6);
    // Clockwise on screen again: the mirror is drawn over the turn, so the stored turn goes back.
    await userEvent.click(canvas.getByRole("button", { name: "Turn 90° clockwise" }));
    await userEvent.click(canvas.getByRole("button", { name: "Done" }));
    await expect((args.onDone as ReturnType<typeof fn>).mock.calls[1][0]).not.toHaveProperty("rotate");
    await userEvent.click(canvas.getByRole("button", { name: "Turn 90° clockwise" }));
  },
};

// A pinch (a wheel with Ctrl, as browsers send it) zooms the photo under the box, which holds its
// place. A plain scroll zooms nothing and is left to the page.
export const Zoomed: Story = {
  args: { recipe: { crop: CROP } },
  play: async ({ canvas, args, userEvent }) => {
    await ready(canvas);
    const before = box(canvas).getBoundingClientRect();
    const stage = canvas.getByTestId("container");
    const at = { clientX: before.left + 20, clientY: before.top + 20 };
    // The library takes its place on the page from a press.
    await fireEvent.mouseDown(stage, at);
    await fireEvent.mouseUp(stage, at);
    const photo = stage.querySelector("img")!;
    const resting = photo.getBoundingClientRect().width;
    // fireEvent answers false when something stopped the event.
    await expect(await fireEvent.wheel(stage, { ...at, deltaY: -60 })).toBe(true);
    await new Promise((r) => setTimeout(r, 60));
    await expect(photo.getBoundingClientRect().width).toBeCloseTo(resting, 0);
    for (const held of [{ ctrlKey: true }, { ctrlKey: true }, { ctrlKey: true }]) {
      await expect(await fireEvent.wheel(stage, { ...at, ...held, deltaY: -30 })).toBe(false);
      await new Promise((r) => setTimeout(r, 30));
    }
    const after = box(canvas).getBoundingClientRect();
    await expect(after.left).toBeCloseTo(before.left, 0);
    await expect(after.width).toBeCloseTo(before.width, 0);
    await userEvent.keyboard("{Enter}");
    const { crop } = (args.onDone as ReturnType<typeof fn>).mock.calls[0][0];
    await expect(crop.w).toBeLessThan(CROP.w - 0.1);
  },
};

export const KeyboardCrop: Story = {
  args: { recipe: { crop: CROP } },
  play: async ({ canvas, userEvent }) => {
    await ready(canvas);
    const before = box(canvas).getBoundingClientRect();
    box(canvas).focus();
    await userEvent.keyboard("{ArrowRight}");
    await expect(box(canvas).getBoundingClientRect().left).toBeCloseTo(before.left + 8, 0);
    await userEvent.keyboard("{Shift>}{ArrowDown}{/Shift}");
    await expect(box(canvas).getBoundingClientRect().height).toBeCloseTo(before.height + 8, 0);
  },
};

export const Light: Story = {
  args: { recipe: { crop: CROP, adjust: LIGHT } },
  play: async ({ canvas, userEvent }) => {
    await ready(canvas);
    await userEvent.click(canvas.getByRole("button", { name: phone() ? "Warmth" : "Light" }));
    const warmth = canvas.getByRole("slider", { name: "Warmth" });
    await expect(warmth).toHaveValue("45");
    await expect(canvas.queryAllByRole("slider")).toHaveLength(phone() ? 1 : 6);
    const photo = canvas.getByTestId("container").querySelector("img")!;
    await expect(photo.style.filter).toMatch(/url/);
    // B held shows the photo without the light; let go, it comes back.
    await userEvent.keyboard("{b>}");
    await expect(photo.style.filter).toBe("");
    await userEvent.keyboard("{/b}");
    await expect(photo.style.filter).toMatch(/url/);
    warmth.focus();
    await userEvent.keyboard("{Shift>}{ArrowRight}{/Shift}");
    await expect(warmth).toHaveValue("55");
    await userEvent.dblClick(warmth);
    await expect(warmth).toHaveValue("0");
    await userEvent.keyboard("{Shift>}{ArrowRight}{ArrowRight}{ArrowRight}{/Shift}");
  },
};

// No room on either side: the sliders sit inside the image's right edge.
export const LightInside: Story = {
  args: { recipe: { adjust: LIGHT } },
  decorators: [(Story) => <div style={{ position: "absolute", inset: 0, width: "calc(100vw - 48px)" }}><Story /></div>],
  play: async ({ canvas, userEvent }) => {
    await ready(canvas);
    if (!phone()) await userEvent.click(canvas.getByRole("button", { name: "Light" }));
    if (!phone()) await expect(canvas.getByRole("group", { name: "Light" })).toHaveAttribute("data-side", "inside");
  },
};

export const ResetAll: Story = {
  args: { recipe: { crop: CROP, rotate: 90, flip: true, adjust: LIGHT } },
  play: async ({ canvas, userEvent, args }) => {
    await ready(canvas);
    await userEvent.click(canvas.getByRole("button", { name: "Reset all" }));
    await userEvent.click(canvas.getByRole("button", { name: "Done" }));
    await expect(args.onDone).toHaveBeenCalledWith({});
  },
};

// The server is making the image: nothing can be changed, and Cancel still works.
export const Busy: Story = {
  args: { recipe: { crop: CROP }, busy: true },
  play: async ({ canvas, userEvent, args }) => {
    await ready(canvas);
    await expect(canvas.getByRole("button", { name: "Saving" })).toHaveAttribute("aria-disabled", "true");
    await userEvent.keyboard("{Enter}");
    await expect(args.onDone).not.toHaveBeenCalled();
    await userEvent.click(canvas.getByRole("button", { name: "Cancel" }));
    await expect(args.onCancel).toHaveBeenCalledTimes(1);
  },
};

export const ErrorState: Story = {
  name: "Error",
  args: { recipe: { crop: CROP }, error: "The image didn't save. Try Done again." },
  play: async ({ canvas }) => {
    await ready(canvas);
    await expect(canvas.getByRole("alert")).toHaveTextContent("The image didn't save. Try Done again.");
    await expect(canvas.getByRole("button", { name: "Done" })).not.toHaveAttribute("aria-disabled");
  },
};
