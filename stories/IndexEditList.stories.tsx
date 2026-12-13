import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, fireEvent, fn, waitFor } from "storybook/test";
import { IndexEditList, type IndexEditEntry } from "@/components/editor/IndexEditList";
import { expectFocusRing } from "./focus-ring";
import { longestTitle, manyRows, shortestTitle } from "./fixtures";

const entries: IndexEditEntry[] = manyRows.map((row) => ({ ...row, id: row.href }));
// Seven studies, so the status reads "Moved to 2 of 7". The second is "Field notes for researchers".
const seven = entries.slice(1);
const NEW = "+ New case study";

type Props = {
  rows: IndexEditEntry[];
  // What a create does: it ends and the row is added ("created"), it never ends ("pending"), or it fails ("error").
  outcome?: "created" | "pending" | "error";
  onMove: (from: number, to: number) => void;
  onHide: (id: string, hidden: boolean) => void;
  onCreate: (title: string) => void;
};

// Stands in for the cms: it holds the rows the list reports back, since the kit keeps no study data.
function Stateful({ rows: start, outcome = "created", onMove, onHide, onCreate }: Props) {
  const [rows, setRows] = useState(start);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string>();
  return (
    <IndexEditList
      rows={rows}
      pending={pending}
      error={error}
      onMove={(from, to) => {
        onMove(from, to);
        setRows((now) => {
          const next = [...now];
          next.splice(to, 0, ...next.splice(from, 1));
          return next;
        });
      }}
      onHide={(id, hidden) => {
        onHide(id, hidden);
        setRows((now) => now.map((row) => (row.id === id ? { ...row, hidden } : row)));
      }}
      onCreate={(title) => {
        onCreate(title);
        setError(undefined);
        if (outcome === "error") return setError("Could not create the study. Try again.");
        setPending(true);
        if (outcome === "created")
          setTimeout(() => {
            setRows((now) => [...now, { id: `new-${now.length}`, title, year: 2025, href: "/work/new" }]);
            setPending(false);
          }, 200);
      }}
    />
  );
}

const meta = {
  title: "Editor/IndexEditList",
  component: Stateful,
  parameters: { layout: "padded" },
  args: { rows: seven, onMove: fn(), onHide: fn(), onCreate: fn() },
} satisfies Meta<typeof Stateful>;

export default meta;
type Story = StoryObj<typeof meta>;

const rowsOf = (root: HTMLElement) => [...root.querySelectorAll<HTMLElement>("li[data-row]")];
const status = (root: HTMLElement) => root.querySelector<HTMLElement>("p.sr-only[role=status]")!;
const middle = (el: Element) => el.getBoundingClientRect().top + el.getBoundingClientRect().height / 2;

// The list as the owner sees it: it holds local state, so a hide or a move shows.
export const Default: Story = {};

export const Hover: Story = { parameters: { harness: { hover: ".index-edit-grip" } } };

// Tab reaches the first row's grip: the global 2px ring in the foreground token.
export const Focus: Story = {
  play: async ({ canvas, userEvent }) => {
    await userEvent.tab();
    const grip = canvas.getAllByRole("button", { name: /^Move / })[0];
    await expect(grip).toHaveFocus();
    expectFocusRing(grip);
  },
};

export const HiddenRow: Story = {
  args: { rows: seven.map((row, i) => (i === 1 ? { ...row, hidden: true } : row)) },
  play: async ({ canvas, canvasElement }) => {
    const eye = canvas.getByRole("button", { name: "Show Field notes for researchers" });
    await expect(eye).toHaveAttribute("aria-pressed", "true");
    await expect(getComputedStyle(rowsOf(canvasElement)[1].querySelector(".index-row")!).opacity).toBe("0.62");
    // The title is still a link.
    await expect(canvas.getByRole("link", { name: /Field notes for researchers/ })).toHaveAttribute("href", "/work/field-notes");
  },
};

// A row held by its grip: ground fill, the editor's one shadow and the grabbing cursor, with no transition.
export const RowCarried: Story = {
  play: async ({ canvas, canvasElement }) => {
    const grip = canvas.getByRole("button", { name: "Move Field notes for researchers" });
    const y = middle(grip);
    fireEvent.pointerDown(grip, { pointerId: 1, clientY: y, button: 0, buttons: 1 });
    fireEvent.pointerMove(grip, { pointerId: 1, clientY: y + 24, buttons: 1 });
    const row = rowsOf(canvasElement)[1];
    await waitFor(() => expect(row).toHaveAttribute("data-carried"));
    const look = getComputedStyle(row);
    await expect(look.cursor).toBe("grabbing");
    await expect(look.boxShadow).not.toBe("none");
    await expect(look.transitionDuration).toBe("0s");
    // The fill is the ground token of the theme on screen.
    const probe = document.createElement("span");
    probe.style.color = "var(--ground)";
    document.body.append(probe);
    const ground = getComputedStyle(probe).color;
    probe.remove();
    await expect(look.backgroundColor).toBe(ground);
  },
};

// Drag by the grip: the row goes to the place under the pointer, reported once on release, and the grip keeps focus.
export const DragByGrip: Story = {
  play: async ({ canvas, canvasElement, args }) => {
    const grip = canvas.getByRole("button", { name: "Move Atlas" });
    const y = middle(rowsOf(canvasElement)[2]) + 4;
    fireEvent.pointerDown(grip, { pointerId: 1, clientY: middle(grip), button: 0, buttons: 1 });
    fireEvent.pointerMove(grip, { pointerId: 1, clientY: y, buttons: 1 });
    fireEvent.pointerUp(grip, { pointerId: 1, clientY: y });
    await expect(args.onMove).toHaveBeenCalledTimes(1);
    await expect(args.onMove).toHaveBeenCalledWith(0, 2);
    await expect(status(canvasElement)).toHaveTextContent("Moved to 3 of 7");
    await expect(rowsOf(canvasElement)[2]).toHaveTextContent("Atlas");
    await expect(canvas.getByRole("button", { name: "Move Atlas" })).toHaveFocus();
    // A release on the row's own place reports nothing.
    const own = canvas.getByRole("button", { name: "Move Atlas" });
    fireEvent.pointerDown(own, { pointerId: 1, clientY: middle(own), button: 0, buttons: 1 });
    fireEvent.pointerUp(own, { pointerId: 1, clientY: middle(own) });
    await expect(args.onMove).toHaveBeenCalledTimes(1);
  },
};

// Esc, a pointercancel and a lost capture put the row back and report nothing.
export const CancelledDrag: Story = {
  play: async ({ canvas, canvasElement, args, userEvent }) => {
    const grip = canvas.getByRole("button", { name: "Move Atlas" });
    const down = () => {
      fireEvent.pointerDown(grip, { pointerId: 1, clientY: middle(grip), button: 0, buttons: 1 });
      fireEvent.pointerMove(grip, { pointerId: 1, clientY: middle(grip) + 200, buttons: 1 });
    };
    const row = rowsOf(canvasElement)[0];
    down();
    await expect(row).toHaveAttribute("data-carried");
    await userEvent.keyboard("{Escape}");
    await expect(row).not.toHaveAttribute("data-carried");
    await expect(grip).toHaveFocus();
    down();
    fireEvent.pointerCancel(grip, { pointerId: 1 });
    await expect(row).not.toHaveAttribute("data-carried");
    down();
    fireEvent.lostPointerCapture(grip, { pointerId: 1 });
    await expect(row).not.toHaveAttribute("data-carried");
    // The release that follows a cancel is not a move.
    fireEvent.pointerUp(grip, { pointerId: 1, clientY: middle(grip) + 200 });
    await expect(args.onMove).not.toHaveBeenCalled();
    await expect(status(canvasElement)).toBeEmptyDOMElement();
  },
};

// Up and Down on the grip: one move per press, none past the ends, "Moved to 1 of 7", and the grip follows its row.
export const KeyboardMove: Story = {
  play: async ({ canvas, canvasElement, args, userEvent }) => {
    canvas.getByRole("button", { name: "Move Field notes for researchers" }).focus();
    await userEvent.keyboard("{ArrowUp}");
    await expect(args.onMove).toHaveBeenCalledWith(1, 0);
    await expect(status(canvasElement)).toHaveTextContent("Moved to 1 of 7");
    await expect(canvas.getByRole("button", { name: "Move Field notes for researchers" })).toHaveFocus();
    await expect(rowsOf(canvasElement)[0]).toHaveTextContent("Field notes for researchers");
    await userEvent.keyboard("{ArrowUp}");
    await expect(args.onMove).toHaveBeenCalledTimes(1);
    const last = canvas.getByRole("button", { name: `Move ${seven[6].title}` });
    last.focus();
    await userEvent.keyboard("{ArrowDown}");
    await expect(args.onMove).toHaveBeenCalledTimes(1);
  },
};

// The core task: hide the second study, then move it to the top.
export const HideThenMoveToTop: Story = {
  play: async ({ canvas, canvasElement, args, userEvent }) => {
    const eye = canvas.getByRole("button", { name: "Hide Field notes for researchers" });
    await userEvent.click(eye);
    await expect(args.onHide).toHaveBeenCalledTimes(1);
    await expect(args.onHide).toHaveBeenCalledWith("/work/field-notes", true);
    const shown = canvas.getByRole("button", { name: "Show Field notes for researchers" });
    await expect(shown).toHaveAttribute("aria-pressed", "true");
    await expect(shown).toHaveFocus();
    canvas.getByRole("button", { name: "Move Field notes for researchers" }).focus();
    await userEvent.keyboard("{ArrowUp}");
    await expect(rowsOf(canvasElement)[0]).toHaveAttribute("data-hidden");
    await expect(rowsOf(canvasElement)[0]).toHaveTextContent("Field notes for researchers");
    await expect(status(canvasElement)).toHaveTextContent("Moved to 1 of 7");
  },
};

export const NewRowClosed: Story = {
  args: { rows: seven.slice(0, 2) },
  play: async ({ canvas }) => {
    const add = canvas.getByRole("button", { name: NEW });
    await expect(getComputedStyle(add).borderTopStyle).toBe("dashed");
    await add.focus();
    expectFocusRing(add);
  },
};

export const NewRowOpen: Story = {
  args: { rows: seven.slice(0, 2) },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: NEW }));
    await expect(canvas.getByRole("textbox", { name: "Case study title" })).toHaveFocus();
  },
};

export const NewRowEmptyTitle: Story = {
  args: { rows: seven.slice(0, 2) },
  play: async ({ canvas, args, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: NEW }));
    await userEvent.keyboard("   {Enter}");
    await expect(canvas.getByText("Give it a title")).toBeVisible();
    await expect(canvas.getByRole("textbox", { name: "Case study title" })).toHaveFocus();
    await expect(args.onCreate).not.toHaveBeenCalled();
  },
};

// Esc closes the row, drops what was typed and gives focus back to the row.
export const NewRowEscape: Story = {
  args: { rows: seven.slice(0, 2) },
  play: async ({ canvas, args, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: NEW }));
    await userEvent.keyboard("Half a title{Escape}");
    await expect(canvas.getByRole("button", { name: NEW })).toHaveFocus();
    await userEvent.click(canvas.getByRole("button", { name: NEW }));
    await expect(canvas.getByRole("textbox", { name: "Case study title" })).toHaveValue("");
    await expect(args.onCreate).not.toHaveBeenCalled();
  },
};

// Enter with a title calls onCreate once with the title trimmed. The row stays open while it is pending.
export const NewRowPending: Story = {
  args: { rows: seven.slice(0, 2), outcome: "pending" },
  play: async ({ canvas, args, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: NEW }));
    await userEvent.keyboard("  Atlas two  {Enter}");
    await expect(args.onCreate).toHaveBeenCalledWith("Atlas two");
    const field = canvas.getByRole("textbox", { name: "Case study title" });
    await expect(canvas.getByText("Creating Atlas two")).toBeVisible();
    await expect(field).toHaveAttribute("readonly");
    await expect(field).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    await expect(args.onCreate).toHaveBeenCalledTimes(1);
  },
};

// The typed title is kept, the field is editable again and the error is said in words.
export const NewRowError: Story = {
  args: { rows: seven.slice(0, 2), outcome: "error" },
  play: async ({ canvas, args, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: NEW }));
    await userEvent.keyboard("Atlas two{Enter}");
    await expect(args.onCreate).toHaveBeenCalledTimes(1);
    const field = canvas.getByRole("textbox", { name: "Case study title" });
    await expect(canvas.getByText("Could not create the study. Try again.")).toBeVisible();
    await expect(field).toHaveValue("Atlas two");
    await expect(field).not.toHaveAttribute("readonly");
    await expect(field).toHaveFocus();
  },
};

// A created study is added by the parent and the row closes.
export const NewRowCreated: Story = {
  args: { rows: seven.slice(0, 2) },
  play: async ({ canvas, canvasElement, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: NEW }));
    await userEvent.keyboard("Atlas two{Enter}");
    await waitFor(() => expect(rowsOf(canvasElement)).toHaveLength(3));
    await waitFor(() => expect(canvas.getByRole("button", { name: NEW })).toHaveFocus());
  },
};

// One study: its grip shows, and Up and Down report nothing.
export const OneStudy: Story = {
  args: { rows: [shortestTitle].map((row) => ({ ...row, id: row.href })) },
  play: async ({ canvas, args, userEvent }) => {
    canvas.getByRole("button", { name: "Move Atlas" }).focus();
    await userEvent.keyboard("{ArrowUp}{ArrowDown}");
    await expect(args.onMove).not.toHaveBeenCalled();
  },
};

// No studies: the new row alone.
export const NoStudies: Story = { args: { rows: [] } };

export const ManyRows: Story = { args: { rows: entries } };

// The 71-character title wraps in its row, and the eye stays inside the viewport and clear of the title.
export const LongestString: Story = {
  args: { rows: [longestTitle, shortestTitle].map((row) => ({ ...row, id: row.href })) },
  play: async ({ canvasElement }) => {
    const [first] = rowsOf(canvasElement);
    const eye = first.querySelector(".index-edit-eye")!.getBoundingClientRect();
    const link = first.querySelector(".index-row")!.getBoundingClientRect();
    await expect(eye.right).toBeLessThanOrEqual(window.innerWidth);
    await expect(link.right).toBeLessThanOrEqual(eye.left);
    await expect(eye.width).toBeGreaterThanOrEqual(44);
    await expect(eye.height).toBeGreaterThanOrEqual(44);
    await expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(window.innerWidth);
  },
};
