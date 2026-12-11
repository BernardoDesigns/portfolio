import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, fn } from "storybook/test";
import { BlockPicker } from "@/components/editor/BlockPicker";
import { blockTypes, stress } from "./fixtures";
import { caseStudyFrame } from "./frame";
import { expectFocusRing } from "./focus-ring";
import { Seam } from "./seam";

const meta = {
  title: "Editor/BlockPicker",
  component: BlockPicker,
  parameters: { layout: "fullscreen" },
  decorators: [caseStudyFrame],
  args: { types: blockTypes, onPick: fn(), onClose: fn() },
  // The picker open under its add line, as it is once "+" is pressed.
  render: (args) => (
    <Seam open>
      <BlockPicker {...args} />
    </Seam>
  ),
} satisfies Meta<typeof BlockPicker>;

export default meta;
type Story = StoryObj<typeof meta>;

type Play = NonNullable<Story["play"]>;
type PlayContext = Parameters<Play>[0];

const rows = (canvas: PlayContext["canvas"]) => canvas.queryAllByRole("option").map((row) => row.textContent);
const field = (canvas: PlayContext["canvas"]) => canvas.getByRole("combobox", { name: "Filter block types" });
const highlighted = (canvas: PlayContext["canvas"]) =>
  canvas.getAllByRole("option").filter((row) => row.getAttribute("aria-selected") === "true").map((row) => row.textContent);

// Local state, so "+" opens the picker and Esc, Tab and a pick shut it, as a page would. The filter text is the picker's own and
// goes with it.
function Host({ onPick }: { onPick: (type: string) => void }) {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  return (
    <Seam open={open} onAdd={() => setOpen((was) => !was)}>
      {open && (
        <BlockPicker
          types={blockTypes}
          onPick={(type) => {
            onPick(type);
            close();
          }}
          onClose={close}
        />
      )}
    </Seam>
  );
}

// Reached as a person does: Tab to "+" and Enter. Focus lands in the filter field, and the dialog is named "Add block".
export const PickerOpen: Story = {
  render: (args) => <Host onPick={args.onPick} />,
  play: async ({ canvas, userEvent }) => {
    await userEvent.tab();
    await userEvent.keyboard("{Enter}");
    await expect(canvas.getByRole("dialog", { name: "Add block" })).toBeVisible();
    await expect(field(canvas)).toHaveFocus();
    await expect(rows(canvas)).toEqual(blockTypes);
    await expect(canvas.getByRole("button", { name: "Add block" })).toHaveAttribute("aria-expanded", "true");
  },
};

// The ten block types of the schema.
export const ManyItems: Story = {
  play: async ({ canvas }) => {
    await expect(rows(canvas)).toHaveLength(10);
    await expect(highlighted(canvas)).toEqual(["Section heading"]);
    await expect(field(canvas)).toHaveFocus();
  },
};

// Typing keeps the names that contain the text, whatever its case, and puts the highlight back on the first.
export const Filtered: Story = {
  play: async ({ canvas, userEvent }) => {
    await userEvent.type(field(canvas), "TE");
    await expect(rows(canvas)).toEqual(["Text", "Before / after", "Quote"]);
    await expect(highlighted(canvas)).toEqual(["Text"]);
    await expect(field(canvas)).toHaveFocus();
  },
};

export const OneItem: Story = {
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.type(field(canvas), "gal");
    await expect(rows(canvas)).toEqual(["Gallery"]);
    await userEvent.keyboard("{Enter}");
    await expect(args.onPick).toHaveBeenCalledWith("Gallery");
  },
};

// No match: the list reads the typed text back, and Enter does nothing.
export const Empty: Story = {
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.type(field(canvas), "zzz");
    await expect(rows(canvas)).toEqual([]);
    await expect(canvas.getByRole("status")).toHaveTextContent('No block called "zzz"');
    await userEvent.keyboard("{Enter}");
    await expect(args.onPick).not.toHaveBeenCalled();
    await expect(canvas.queryByRole("listbox")).toBeNull();
  },
};

// Up and Down move the highlight and wrap, focus stays in the field, and Enter picks the highlighted row.
export const Keyboard: Story = {
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.keyboard("{ArrowDown}{ArrowDown}");
    await expect(highlighted(canvas)).toEqual(["Image"]);
    await expect(field(canvas)).toHaveFocus();
    await expect(field(canvas)).toHaveAttribute("aria-activedescendant", canvas.getByRole("option", { name: "Image" }).id);
    await userEvent.keyboard("{ArrowUp}{ArrowUp}{ArrowUp}");
    await expect(highlighted(canvas)).toEqual(["Spacer"]);
    await userEvent.keyboard("{ArrowDown}{Enter}");
    await expect(args.onPick).toHaveBeenCalledWith("Section heading");
  },
};

// Esc closes the picker only, focus goes back to "+", and the text typed is gone when it opens again.
export const EscapeAndClear: Story = {
  render: (args) => <Host onPick={args.onPick} />,
  play: async ({ canvas, userEvent }) => {
    const add = canvas.getByRole("button", { name: "Add block" });
    await userEvent.click(add);
    await userEvent.type(field(canvas), "gal");
    await userEvent.keyboard("{Escape}");
    await expect(canvas.queryByRole("dialog")).toBeNull();
    await expect(add).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    await expect(field(canvas)).toHaveValue("");
    await expect(rows(canvas)).toEqual(blockTypes);
  },
};

// A pick fires onPick with the type and closes the layer.
export const PickByPointer: Story = {
  render: (args) => <Host onPick={args.onPick} />,
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Add block" }));
    await userEvent.click(canvas.getByRole("option", { name: "Quote" }));
    await expect(args.onPick).toHaveBeenCalledWith("Quote");
    await expect(canvas.queryByRole("dialog")).toBeNull();
  },
};

// A real pointer on a row: the highlight follows it, in the two colors traded.
export const Hover: Story = { parameters: { harness: { hover: '[role="option"]:nth-child(4)' } } };

export const Focus: Story = {
  play: async ({ canvas }) => {
    expectFocusRing(field(canvas), undefined, "--ground");
  },
};

// A row held down: it has the look it has under the pointer, and nothing is picked until release.
export const Active: Story = {
  parameters: { harness: { hover: '[role="option"]:nth-child(4)' } },
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.pointer({ keys: "[MouseLeft>]", target: canvas.getByRole("option", { name: "Video" }) });
    await expect(args.onPick).not.toHaveBeenCalled();
  },
};

// The longest label a block type could carry: 60 characters. It wraps inside the picker and the picker never widens.
export const LongestString: Story = {
  args: { types: [...blockTypes, stress.label] },
  play: async ({ canvas, canvasElement }) => {
    const row = canvas.getByRole("option", { name: stress.label });
    const box = canvasElement.querySelector(".editor-picker")!.getBoundingClientRect();
    await expect(row.getBoundingClientRect().right).toBeLessThanOrEqual(box.right + 1);
    await expect(box.right).toBeLessThanOrEqual(document.documentElement.clientWidth);
    await expect(box.left).toBeGreaterThanOrEqual(0);
  },
};
