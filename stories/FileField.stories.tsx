import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, fn } from "storybook/test";
import { FileField } from "@/components/editor/FileField";
import { fileField } from "./fixtures";
import { expectFocusLine } from "./focus-ring";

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

// Tab reaches the real input, and the line under the row it covers goes to 2px.
export const Focus: Story = {
  args: { hasFile: true, fileName: fileField.short },
  play: async ({ canvasElement, userEvent }) => {
    await userEvent.tab();
    expectFocusLine(row(canvasElement), input(canvasElement));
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

// A file on its way up: the row's own rule is the progress line, filled as far as the file has come, and the status says
// the same in words. The popover keeps its size.
export const Sending: Story = {
  args: { fileName: fileField.longest, status: "Uploading 42%", progress: 0.42 },
  play: async ({ canvasElement }) => {
    const line = canvasElement.querySelector<HTMLElement>(".editor-progress")!;
    await expect(line).toHaveAttribute("aria-hidden", "true");
    await expect(line.style.getPropertyValue("--progress")).toBe("0.42");
    const [rule, bar] = [row(canvasElement).getBoundingClientRect(), line.getBoundingClientRect()];
    await expect(Math.abs(bar.bottom - rule.bottom)).toBeLessThanOrEqual(1);
    await expect(bar.height).toBe(2);
    await expect(canvasElement.querySelector('[role="status"]')).toHaveTextContent("Uploading 42%");
  },
};

// The server is making the web sizes: nothing to count, so the line sweeps.
export const MakingSizes: Story = {
  args: { fileName: fileField.longest, status: "Making web sizes…", progress: null },
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelector(".editor-progress")).toHaveAttribute("data-busy", "");
  },
};
