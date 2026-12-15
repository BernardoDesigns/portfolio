import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, fn } from "storybook/test";
import { AddBlockLine } from "@/components/editor/AddBlockLine";
import { caseStudyFrame } from "./frame";
import { expectFocusTrade } from "./focus-ring";
import { Seam } from "./seam";

const meta = {
  title: "Editor/AddBlockLine",
  component: AddBlockLine,
  parameters: { layout: "fullscreen" },
  decorators: [caseStudyFrame],
  args: { onAdd: fn() },
  render: (args) => <Seam {...args} />,
} satisfies Meta<typeof AddBlockLine>;

export default meta;
type Story = StoryObj<typeof meta>;

const tops = (root: HTMLElement) => [...root.querySelectorAll(".editor-block")].map((block) => block.getBoundingClientRect().top + window.scrollY);
const shown = (el: Element) => getComputedStyle(el).opacity === "1";

// At rest the seam is bare: the line and the "+" are there for the keyboard but not drawn, and take no room.
export const Default: Story = {
  play: async ({ canvas, canvasElement }) => {
    const add = canvas.getByRole("button", { name: "Add block" });
    const line = canvasElement.querySelector(".editor-add")!;
    await expect(shown(add)).toBe(false);
    await expect(getComputedStyle(line, "::before").opacity).toBe("0");
    await expect(getComputedStyle(line).position).toBe("absolute");
  },
};

// The harness puts a real pointer on the seam: the line and the "+" show.
export const AddLine: Story = { parameters: { harness: { hover: ".editor-add" } } };

export const Hover: Story = { parameters: { harness: { hover: ".editor-add-btn" } } };

// Keyboard focus on the "+" shows the line with no fade and no travel, and the blocks do not shift.
export const Focus: Story = {
  play: async ({ canvas, canvasElement, userEvent }) => {
    // The fonts may still be arriving, and a late face reflows the heading: measure once they are in.
    await document.fonts.ready;
    const before = tops(canvasElement);
    await userEvent.tab();
    const add = canvas.getByRole("button", { name: "Add block" });
    await expect(add).toHaveFocus();
    await expect(shown(add)).toBe(true);
    await expect(getComputedStyle(add).transitionDuration).toBe("0s");
    await expect(getComputedStyle(canvasElement.querySelector(".editor-add")!, "::before").transitionDuration).toBe("0s");
    expectFocusTrade(add, "--ground");
    await expect(tops(canvasElement)).toEqual(before);
  },
};

// A button held down. It has no look of its own: it is the one it has under the pointer, and nothing fires until release.
export const Active: Story = {
  parameters: { harness: { hover: ".editor-add-btn" } },
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.pointer({ keys: "[MouseLeft>]", target: canvas.getByRole("button", { name: "Add block" }) });
    await expect(args.onAdd).not.toHaveBeenCalled();
  },
};

// Open, the line stays drawn; "+" says so and Enter and Space press it.
export const Pressing: Story = {
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.tab();
    await userEvent.keyboard("{Enter}");
    await userEvent.keyboard(" ");
    await expect(args.onAdd).toHaveBeenCalledTimes(2);
    await expect(canvas.getByRole("button", { name: "Add block" })).toHaveAttribute("aria-expanded", "false");
  },
};

// Where a dragged block would land: the line alone, with no "+".
export const DropTarget: Story = {
  args: { dropTarget: true },
  play: async ({ canvas, canvasElement }) => {
    await expect(canvas.queryByRole("button")).toBeNull();
    await expect(getComputedStyle(canvasElement.querySelector(".editor-add")!, "::before").opacity).toBe("1");
  },
};
