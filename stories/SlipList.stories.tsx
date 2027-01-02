import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, fn, userEvent, waitFor } from "storybook/test";
import { StatusChip } from "@/components/editor/PointerMenu";
import { SlipList, type SlipRow } from "@/components/editor/SlipList";

// Stands in for the chip's parent, as /edit wires it: the list is the status chip's child, so it is the bar's alert line.
const onChip = fn();
const two: SlipRow[] = [
  { id: "slip-1", where: "Summary", before: "recieve", after: "receive", ticked: true },
  { id: "slip-2", where: "Text, block 6", before: "vibe-coded", after: "vibe coded", ticked: false },
];
const many = (count: number): SlipRow[] =>
  Array.from({ length: count }, (_, at) => ({ id: `slip-${at + 1}`, where: `Text, block ${at + 2}`, before: `teh plan ${at + 1}`, after: `the plan ${at + 1}`, ticked: true }));

const meta = {
  title: "Editor/SlipList",
  component: SlipList,
  parameters: { layout: "fullscreen" },
  args: { rows: two, onTick: fn(), onFix: fn(), onAsIs: fn(), onCancel: fn() },
  render: (args) => (
    <StatusChip status="unpublished" toolsOpen onAction={onChip}>
      <SlipList {...args} />
    </StatusChip>
  ),
} satisfies Meta<typeof SlipList>;

export default meta;
type Story = StoryObj<typeof meta>;

const list = (root: HTMLElement) => root.querySelector<HTMLElement>(".editor-slips")!;
const names = (root: HTMLElement) => [...root.querySelectorAll(".editor-slips button")].map((button) => button.textContent);

// Two found, one of them doubted: it opens unticked, and the button counts the ticks.
export const Two: Story = {
  play: async ({ canvas, canvasElement, args }) => {
    await expect(list(canvasElement)).toHaveAttribute("role", "group");
    // The bar's Publish under the list is the one pink button.
    await expect(canvasElement.querySelectorAll(".editor-slips .editor-fill")).toHaveLength(0);
    await expect(list(canvasElement)).toHaveTextContent("Unticked words stay as written and aren't raised again.");
    await expect(list(canvasElement).querySelector(".editor-slips-count")).toHaveTextContent("2 slips found");
    await waitFor(() => expect(list(canvasElement).querySelector(".editor-slips-count")).toHaveFocus());
    await expect([...canvasElement.querySelectorAll(".editor-slips li")].map((row) => row.textContent)).toEqual(["Summary · recieve → receive", "Text, block 6 · vibe-coded → vibe coded"]);
    await expect(names(canvasElement)).toEqual(["Fix 1 and publish", "Publish as is", "Cancel"]);
    for (const button of canvasElement.querySelectorAll(".editor-slips button")) await expect(button.getBoundingClientRect().height).toBeGreaterThanOrEqual(44);
    // The list is the bar's own line: flush on the bar.
    const bar = canvasElement.querySelector(".editor-bar")!;
    await expect(Math.round(list(canvasElement).getBoundingClientRect().bottom)).toBe(Math.round(bar.getBoundingClientRect().top));
    await userEvent.click(canvas.getByRole("checkbox", { name: /vibe-coded/ }));
    await expect(args.onTick).toHaveBeenCalledWith("slip-2", true);
    await userEvent.click(canvas.getByRole("button", { name: "Fix 1 and publish" }));
    await expect(args.onFix).toHaveBeenCalledWith(true);
    await userEvent.click(canvas.getByRole("button", { name: "Publish as is" }));
    await expect(args.onAsIs).toHaveBeenCalledWith(true);
    // Esc inside the list closes it and never reaches the chip, where it would leave edit mode.
    canvas.getByRole("button", { name: "Cancel" }).focus();
    await userEvent.keyboard("{Escape}");
    await expect(args.onCancel).toHaveBeenCalledTimes(1);
    await expect(onChip).not.toHaveBeenCalled();
  },
};

export const One: Story = {
  args: { rows: two.slice(0, 1) },
  play: async ({ canvasElement }) => {
    await expect(list(canvasElement).querySelector(".editor-slips-count")).toHaveTextContent("1 slip found");
  },
};

// Nothing ticked: there is nothing to fix, and Publish as is is the way on.
export const NoneTicked: Story = {
  args: { rows: two.map((row) => ({ ...row, ticked: false })) },
  play: async ({ canvas, args }) => {
    const fix = canvas.getByRole("button", { name: "Fix 0 and publish" });
    await expect(fix).toHaveAttribute("aria-disabled", "true");
    await userEvent.click(fix);
    await expect(args.onFix).not.toHaveBeenCalled();
  },
};

// Twelve: as tall as the window allows, so all of them show and nothing scrolls.
export const Twelve: Story = {
  args: { rows: many(12) },
  play: async ({ canvas, canvasElement }) => {
    const rows = canvasElement.querySelector<HTMLElement>(".editor-slips-list")!;
    await expect(list(canvasElement).getBoundingClientRect().top).toBeGreaterThanOrEqual(0);
    if (rows.scrollHeight <= rows.clientHeight) await expect(canvas.getByRole("button", { name: "Fix 12 and publish" })).not.toHaveAttribute("aria-disabled");
  },
};

// Forty: only the rows scroll, and the fixes can't be sent until the last row has been in view.
export const Forty: Story = {
  args: { rows: many(40) },
  play: async ({ canvas, canvasElement, args }) => {
    const rows = canvasElement.querySelector<HTMLElement>(".editor-slips-list")!;
    await expect(rows.scrollHeight).toBeGreaterThan(rows.clientHeight);
    await expect(list(canvasElement).getBoundingClientRect().top).toBeGreaterThanOrEqual(0);
    const fix = canvas.getByRole("button", { name: "Fix 40 and publish" });
    await expect(fix).toHaveAttribute("aria-disabled", "true");
    await expect(list(canvasElement)).toHaveTextContent("Scroll to the end of the list first.");
    await userEvent.click(fix);
    await expect(args.onFix).not.toHaveBeenCalled();
    rows.scrollTo(0, rows.scrollHeight);
    await waitFor(() => expect(fix).not.toHaveAttribute("aria-disabled"));
    await expect(list(canvasElement)).not.toHaveTextContent("Scroll to the end of the list first.");
  },
};

// A fix that can't be placed any more: the row says so, and nothing was sent.
export const Refused: Story = {
  args: { rows: [{ ...two[0], refused: true }, two[1]] },
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelector(".editor-slips li[data-refused] .editor-slip-refused")).toHaveTextContent("This line changed since it was read. Nothing was published.");
  },
};

// The longest a row gets: a place with a slide in it, and a fix near the 200 character bound. It wraps inside the list.
export const LongRow: Story = {
  args: {
    rows: [
      {
        id: "slip-1",
        where: "Caption, block 14, slide 12",
        before: "the scheduling board that every front desk in the pilot clinics had been keeping by memory for yaers before anyone thought to write the rules down anywhere at all",
        after: "the scheduling board that every front desk in the pilot clinics had been keeping by memory for years before anyone thought to write the rules down anywhere at all",
        ticked: true,
      },
    ],
  },
  play: async ({ canvasElement }) => {
    const rows = canvasElement.querySelector<HTMLElement>(".editor-slips-list")!;
    await expect(rows.scrollWidth).toBeLessThanOrEqual(rows.clientWidth);
    await expect(list(canvasElement).getBoundingClientRect().right).toBeLessThanOrEqual(window.innerWidth);
  },
};

// Local state, as the editor holds it: the ticks are the parent's, and each button closes the list.
function Stateful() {
  const [rows, setRows] = useState(two);
  const [said, setSaid] = useState<string | null>(null);
  return (
    <>
      <p>{said}</p>
      <StatusChip status="unpublished" toolsOpen onAction={onChip}>
        {said === null && (
          <SlipList
            rows={rows}
            onTick={(id, ticked) => setRows(rows.map((row) => (row.id === id ? { ...row, ticked } : row)))}
            onFix={() => setSaid(`Fixed ${rows.filter((row) => row.ticked).length}`)}
            onAsIs={() => setSaid("As is")}
            onCancel={() => setSaid("Cancelled")}
          />
        )}
      </StatusChip>
    </>
  );
}

export const Ticked: Story = {
  render: () => <Stateful />,
  play: async ({ canvas, canvasElement }) => {
    await userEvent.click(canvas.getByRole("checkbox", { name: /vibe-coded/ }));
    await expect(names(canvasElement)[0]).toBe("Fix 2 and publish");
    await userEvent.click(canvas.getByRole("checkbox", { name: /recieve/ }));
    await expect(names(canvasElement)[0]).toBe("Fix 1 and publish");
    await userEvent.click(canvas.getByRole("button", { name: "Fix 1 and publish" }));
    await expect(canvasElement.querySelector(".editor-slips")).toBeNull();
    await expect(canvas.getByText("Fixed 1")).toBeVisible();
  },
};
