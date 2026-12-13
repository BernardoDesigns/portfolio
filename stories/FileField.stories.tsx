import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, fn } from "storybook/test";
import { FileField } from "@/components/editor/FileField";
import { fileField } from "./fixtures";
import { expectFocusRing } from "./focus-ring";

// The popover's own box, in the flow: the field is drawn on the editor's Ink surface, 360px wide, as it is in the popover.
const meta = {
  title: "Editor/FileField",
  component: FileField,
  parameters: { layout: "centered" },
  decorators: [
    (Story) => (
      <div className="editor-surface editor-popover" style={{ width: "min(360px, calc(100vw - 2rem))" }}>
        <Story />
      </div>
    ),
  ],
  args: { label: "Image", hasFile: false, accept: fileField.accept, onPick: fn(), "data-field": "replace" },
} satisfies Meta<typeof FileField>;

export default meta;
type Story = StoryObj<typeof meta>;

const input = (root: HTMLElement) => root.querySelector<HTMLInputElement>('input[type="file"]')!;
const row = (root: HTMLElement) => root.querySelector<HTMLElement>(".editor-file-row")!;
const said = (root: HTMLElement, id: string | null) => id!.split(" ").map((one) => root.querySelector(`[id="${one}"]`)!.textContent).join(" ");

// A new empty block: the action says "Choose file" and the right cell says there is no image.
export const Default: Story = {
  play: async ({ canvasElement, args }) => {
    const field = input(canvasElement);
    await expect(said(canvasElement, field.getAttribute("aria-labelledby"))).toBe("Image Choose file");
    await expect(said(canvasElement, field.getAttribute("aria-describedby"))).toBe("No image yet");
    await expect(field).toHaveAttribute("data-field", "replace");
    await expect(row(canvasElement).getBoundingClientRect().height).toBeGreaterThanOrEqual(44);
    // The status line is there and empty.
    await expect(canvasElement.querySelector('[role="status"]')).toBeEmptyDOMElement();
    // It takes no room: the row's bottom to the field's bottom is nothing.
    const whole = canvasElement.querySelector(".editor-file")!.getBoundingClientRect();
    await expect(Math.round(whole.bottom - row(canvasElement).getBoundingClientRect().bottom)).toBe(0);
    await expect(args.onPick).not.toHaveBeenCalled();
  },
};

export const HasFile: Story = {
  args: { hasFile: true, fileName: fileField.short },
  play: async ({ canvasElement }) => {
    await expect(said(canvasElement, input(canvasElement).getAttribute("aria-labelledby"))).toBe("Image Replace file");
    await expect(said(canvasElement, input(canvasElement).getAttribute("aria-describedby"))).toBe(fileField.short);
  },
};

export const Uploading: Story = { args: { hasFile: true, fileName: fileField.short, status: fileField.uploading } };

export const Uploaded: Story = { args: { hasFile: true, fileName: fileField.short, status: fileField.uploaded } };

export const ErrorState: Story = {
  args: { hasFile: true, fileName: fileField.short, status: fileField.error, statusIsError: true },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("status")).toHaveTextContent(fileField.error);
    // The error icon sits beside the words; a plain status has none.
    await expect(canvas.getByRole("status").querySelector("svg")).not.toBeNull();
  },
};

// Hover on the row fills the action cell Poured grey with Ink type.
export const Hover: Story = {
  args: { hasFile: true, fileName: fileField.short },
  parameters: { harness: { hover: ".editor-file-row" } },
};

// Tab reaches the real input, and the ring is drawn on the row it covers, in --ground on the Ink surface.
export const Focus: Story = {
  args: { hasFile: true, fileName: fileField.short },
  play: async ({ canvasElement, userEvent }) => {
    await userEvent.tab();
    expectFocusRing(row(canvasElement), input(canvasElement), "--ground");
  },
};

// An 82-character file name stays on one line, cut at its end inside its cell. The row is as wide as the field.
export const LongestString: Story = {
  args: { hasFile: true, fileName: fileField.longest, status: fileField.uploaded },
  play: async ({ canvasElement }) => {
    const name = canvasElement.querySelector<HTMLElement>(".editor-file-name")!;
    await expect(name.scrollWidth).toBeGreaterThan(name.clientWidth);
    await expect(name.getBoundingClientRect().height).toBeLessThan(30);
    await expect(row(canvasElement).getBoundingClientRect().right).toBeLessThanOrEqual(canvasElement.querySelector(".editor-popover")!.getBoundingClientRect().right);
    await expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(document.documentElement.clientWidth);
  },
};

// Choosing a file calls onPick once with it, and the input is cleared, so the same file chosen again calls it again.
export const PicksFile: Story = {
  play: async ({ canvasElement, args, userEvent }) => {
    const file = new File(["x"], fileField.short, { type: "image/png" });
    await userEvent.upload(input(canvasElement), file);
    await expect(args.onPick).toHaveBeenCalledTimes(1);
    await expect(args.onPick).toHaveBeenCalledWith(file);
    await expect(input(canvasElement).value).toBe("");
    await userEvent.upload(input(canvasElement), file);
    await expect(args.onPick).toHaveBeenCalledTimes(2);
  },
};
