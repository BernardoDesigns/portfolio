import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, fn, userEvent, within } from "storybook/test";
import { HISTORY, HistoryList, type HistoryRow } from "@/components/editor/HistoryList";
import { StatusChip } from "@/components/editor/PointerMenu";

// The session's history as /edit wires it: a child of the status chip, hanging above the page tools where the Page menu
// hangs. The steps themselves live in lib/puck/history.tsx. Here the rows are given.
const ROWS: HistoryRow[] = [
  { id: "now", label: HISTORY.now, time: "3:20 PM" },
  { id: "s3", label: "Typed in a text block", time: "3:13 PM" },
  { id: "s2", label: "Added an image", time: "3:02 PM" },
  { id: "s1", label: "Moved a slide show up", time: "2:55 PM" },
  { id: "open", label: HISTORY.opened("2:41 PM") },
];
const MANY: HistoryRow[] = [
  ROWS[0],
  ...Array.from({ length: 40 }, (_, at) => ({ id: `m${at}`, label: at % 3 ? "Typed in a text block" : "Changed settings", time: `2:${String(59 - at).padStart(2, "0")} PM` })),
  { id: "open", label: HISTORY.earliest("Dec 29, 11:02 PM") },
];

const meta = {
  title: "Editor/HistoryList",
  component: HistoryList,
  parameters: { layout: "fullscreen" },
  args: { rows: ROWS, count: 3, onLook: fn(), onBack: fn(), onRestore: fn(), onClose: fn() },
  render: (args) => (
    <StatusChip status="unpublished" toolsOpen pageOpen onAction={fn()}>
      <HistoryList {...args} />
    </StatusChip>
  ),
} satisfies Meta<typeof HistoryList>;

export default meta;
type Story = StoryObj<typeof meta>;

// A row pressed is the one looked at, and Back to now lets go of it, as the editor does it.
function Stateful({ rows = ROWS, count = 3 }: { rows?: HistoryRow[]; count?: number }) {
  const [looking, setLooking] = useState<string | null>(null);
  const [restored, setRestored] = useState<string | null>(null);
  const time = rows.find((row) => row.id === looking)?.time ?? "";
  return (
    <StatusChip status="unpublished" toolsOpen pageOpen pinned={looking !== null} onAction={fn()}>
      <HistoryList
        rows={rows}
        count={count}
        looking={looking}
        lookingTime={time}
        restored={restored}
        onLook={(id) => (setRestored(null), setLooking(id))}
        onBack={() => setLooking(null)}
        onRestore={() => (setRestored(HISTORY.restored(time)), setLooking(null))}
        onClose={fn()}
      />
    </StatusChip>
  );
}

export const Default: Story = {
  play: async ({ canvasElement }) => {
    const list = within(canvasElement).getByRole("dialog", { name: "History" });
    const rows = within(list).getAllByRole("option");
    await expect(rows).toHaveLength(5);
    await expect(rows[0]).toHaveFocus();
    await expect(list).toHaveTextContent("3 steps");
    // Nothing looked at: no Restore, no Back to now.
    await expect(within(list).queryByRole("button")).toBeNull();
  },
};

// Opened and nothing done: "Now" alone.
export const Empty: Story = {
  args: { rows: [ROWS[0]], count: 0 },
  play: async ({ canvasElement }) => {
    const list = within(canvasElement).getByRole("dialog", { name: "History" });
    await expect(within(list).getAllByRole("option")).toHaveLength(1);
    await expect(list).toHaveTextContent(HISTORY.empty);
  },
};

// A look: the row is the selected one, and the two ways out show.
export const Looking: Story = {
  render: () => <Stateful />,
  play: async ({ canvasElement }) => {
    const list = within(canvasElement).getByRole("dialog", { name: "History" });
    await userEvent.click(within(list).getAllByRole("option")[2]);
    await expect(within(list).getAllByRole("option")[2]).toHaveAttribute("aria-selected", "true");
    await expect(within(list).getByRole("button", { name: HISTORY.back })).toBeVisible();
    await expect(within(list).getByRole("button", { name: HISTORY.restore("3:02 PM") })).toBeVisible();
    // Escape is Back to now, and the list stays.
    await userEvent.keyboard("{Escape}");
    await expect(within(list).queryByRole("button")).toBeNull();
    await expect(within(list).getAllByRole("option")[0]).toHaveFocus();
  },
};

export const Restored: Story = {
  render: () => <Stateful />,
  play: async ({ canvasElement }) => {
    const list = within(canvasElement).getByRole("dialog", { name: "History" });
    await userEvent.click(within(list).getAllByRole("option")[1]);
    await userEvent.click(within(list).getByRole("button", { name: HISTORY.restore("3:13 PM") }));
    await expect(within(list).getByRole("status")).toHaveTextContent(HISTORY.restored("3:13 PM"));
  },
};

// Many steps: the rows scroll inside the list, and the header and foot stay.
export const Crowded: Story = {
  render: () => <Stateful rows={MANY} count={40} />,
  play: async ({ canvasElement }) => {
    const rows = canvasElement.querySelector<HTMLElement>(".editor-history ul")!;
    await expect(rows.scrollHeight).toBeGreaterThan(rows.clientHeight);
  },
};

export const StartedOver: Story = { args: { rows: [ROWS[0]], count: 0, startedOver: true } };
export const NotKept: Story = { args: { notKept: true } };
export const Busy: Story = { args: { disabled: true } };
