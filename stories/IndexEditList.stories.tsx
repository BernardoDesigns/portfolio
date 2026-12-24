import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, fireEvent, fn, waitFor } from "storybook/test";
import { IndexEditList, type IndexEditEntry } from "@/components/editor/IndexEditList";
import { expectFocusTrade } from "./focus-ring";
import { longestTitle, manyRows, shortestTitle } from "./fixtures";

const entries: IndexEditEntry[] = manyRows.map((row) => ({ ...row, id: row.href }));
// Seven studies, so the status reads "Moved to 2 of 7". The second is "Field notes for researchers".
const seven = entries.slice(1).map((row) => ({ ...row, live: true }));
// The row menu is fixed to the screen, over the page.
const menuLine = (name: string) => [...document.querySelectorAll<HTMLElement>(".index-edit-menu[data-open] button")].find((line) => line.textContent === name)!;
const NEW = "+ New case study";

type Props = {
  rows: IndexEditEntry[];
  // What a create does: it ends and the row is added ("created"), it never ends ("pending"), or it fails ("error").
  outcome?: "created" | "pending" | "error";
  onMove: (from: number, to: number) => void;
  onHide: (id: string, hidden: boolean) => void;
  onLock: (id: string, locked: boolean) => void;
  onDuplicate: (id: string) => void;
  onUnpublish: (id: string) => void;
  onDelete: (id: string) => void;
  onCreate: (title: string) => void;
};

// Stands in for the cms: it holds the rows the list reports back, since the kit keeps no study data.
function Stateful({ rows: start, outcome = "created", onMove, onHide, onLock, onDuplicate, onUnpublish, onDelete, onCreate }: Props) {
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
      onLock={(id, locked) => {
        onLock(id, locked);
        setRows((now) => now.map((row) => (row.id === id ? { ...row, locked } : row)));
      }}
      onDuplicate={(id) => {
        onDuplicate(id);
        setRows((now) => now.flatMap((row) => (row.id === id ? [row, { ...row, id: `${id}-copy`, title: `Copy of ${row.title}`, hidden: true, live: false, status: "Draft" as const }] : [row])));
      }}
      onUnpublish={(id) => {
        onUnpublish(id);
        setRows((now) => now.map((row) => (row.id === id ? { ...row, hidden: true, live: false } : row)));
      }}
      onDelete={(id) => {
        onDelete(id);
        setRows((now) => now.filter((row) => row.id !== id));
      }}
      onCreate={(title) => {
        onCreate(title);
        setError(undefined);
        if (outcome === "error") return setError("Could not create the study. Try again.");
        setPending(true);
        if (outcome === "created")
          setTimeout(() => {
            setRows((now) => [...now, { id: `new-${now.length}`, title, href: "/work/new" }]);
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
  args: { rows: seven, onMove: fn(), onHide: fn(), onLock: fn(), onDuplicate: fn(), onUnpublish: fn(), onDelete: fn(), onCreate: fn() },
} satisfies Meta<typeof Stateful>;

export default meta;
type Story = StoryObj<typeof meta>;

const rowsOf = (root: HTMLElement) => [...root.querySelectorAll<HTMLElement>("li[data-row]")];
const status = (root: HTMLElement) => root.querySelector<HTMLElement>("p.sr-only[role=status]")!;
const middle = (el: Element) => el.getBoundingClientRect().top + el.getBoundingClientRect().height / 2;

// The list as the owner sees it: it holds local state, so a hide or a move shows.
export const Default: Story = {};

export const Hover: Story = { parameters: { harness: { hover: ".index-edit-grip" } } };

// Tab reaches the first row's grip: it trades its two colors, as it does under the pointer.
export const Focus: Story = {
  play: async ({ canvas, userEvent }) => {
    await userEvent.tab();
    const grip = canvas.getAllByRole("button", { name: /^Move / })[0];
    await expect(grip).toHaveFocus();
    expectFocusTrade(grip, "--fg");
  },
};

export const HiddenRow: Story = {
  args: { rows: seven.map((row, i) => (i === 1 ? { ...row, hidden: true } : row)) },
  play: async ({ canvas, canvasElement }) => {
    // Nothing in the row says hidden to the eye but the dimmed title: no mark, no closed eye (Bernardo, Dec 24, 2026).
    await expect(rowsOf(canvasElement)[1].querySelector(".index-mark")).toBeNull();
    // The number and the title dim; the arrow, and the link that holds them, stay whole.
    const strength = (selector: string) => getComputedStyle(rowsOf(canvasElement)[1].querySelector(selector)!).opacity;
    await expect([".index-num", ".index-title", ".index-way", ".index-row"].map(strength)).toEqual(["0.5", "0.5", "1", "1"]);
    // The title is still a link.
    await expect(canvas.getByRole("link", { name: /Field notes for researchers/ })).toHaveAttribute("href", "/work/field-notes");
    // The row says it is hidden to a screen reader, after the study, in a visually hidden element: and only the hidden row does.
    const word = rowsOf(canvasElement)[1].querySelector(".sr-only");
    await expect(word).toHaveTextContent("Hidden");
    await expect(rowsOf(canvasElement)[1].textContent).toMatch(/Field notes for researchers.*Hidden/);
    await expect(canvasElement.querySelectorAll("li[data-row] .sr-only")).toHaveLength(1);
  },
};

// The eye decides whether a study is listed, the lock decides whether it opens. Here the second is hidden, the third
// hidden and locked, the fourth listed and locked (its title whole). A locked row wears a lock in front of its arrow.
export const LockedRow: Story = {
  args: {
    rows: seven.map((row, i) => (i === 1 ? { ...row, hidden: true } : i === 2 ? { ...row, hidden: true, locked: true } : i === 3 ? { ...row, locked: true } : row)),
  },
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelectorAll("li[data-row] .index-edit-more")).toHaveLength(seven.length);
    await expect(canvasElement.querySelectorAll("li[data-row] .index-mark")).toHaveLength(2);
    const listed = rowsOf(canvasElement)[3];
    await expect(listed).not.toHaveAttribute("data-hidden");
    await expect(listed.querySelector(".index-way > svg")).not.toBeNull();
  },
};

// A sample study can't be locked, unpublished or deleted: its menu is the eye and Duplicate.
export const NoLockRow: Story = {
  args: { rows: seven.map((row, i) => (i === 0 ? { ...row, noLock: true } : row)) },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: `More for ${seven[0].title}` }));
    await expect([...document.querySelectorAll('.index-edit-menu[data-open] [role="menuitem"]')].map((line) => line.textContent)).toEqual(["Hide from the index", "Duplicate case study"]);
  },
};

// The menu open on a locked, listed row: two groups, an icon on every line.
export const MenuOpen: Story = {
  args: { rows: seven.map((row, i) => (i === 1 ? { ...row, locked: true } : row)) },
  play: async ({ canvas, userEvent }) => {
    const dots = canvas.getByRole("button", { name: "More for Field notes for researchers" });
    await userEvent.click(dots);
    await expect(dots).toHaveAttribute("aria-expanded", "true");
    await waitFor(() => expect(menuLine("Hide from the index")).toHaveFocus());
    await expect(menuLine("Remove the password")).toBeVisible();
  },
};

// Delete asks first, in the menu's place.
export const MenuAsks: Story = {
  play: async ({ canvas, args, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "More for Field notes for researchers" }));
    await userEvent.click(menuLine("Delete case study…"));
    await waitFor(() => expect(menuLine("Keep it")).toHaveFocus());
    await expect(args.onDelete).not.toHaveBeenCalled();
  },
};

// Takes the grip of a row down and on to a height, as a drag by hand does, and does not let go. The height is read after
// the press, since the press focuses the grip and the page may scroll to it. Waits for the fonts first: rows that grow
// when the type loads move under a pointer already pressed. Returns the height.
const hold = async (grip: HTMLElement, over: () => number) => {
  await document.fonts.ready;
  fireEvent.pointerDown(grip, { pointerId: 1, clientY: middle(grip), button: 0, buttons: 1 });
  const y = over();
  fireEvent.pointerMove(grip, { pointerId: 1, clientY: y, buttons: 1 });
  return y;
};
// What each row's slide is set to, by place. The held row's own is where the pointer has it.
const slides = (root: HTMLElement) => rowsOf(root).map((row) => row.style.transform);

// The core task: the fourth study held over the top row. The three above it have slid down one slot, the rest have not.
// Where each study stands: shown and published (no words), hidden and published, a new draft (hidden until its first
// publish), and live with edits waiting. The words sit in front of the arrow behind Publish's pink dot.
export const Statuses: Story = {
  args: {
    rows: [
      { ...seven[0], status: "Published" },
      { ...seven[1], status: "Published", hidden: true },
      { ...seven[2], status: "Draft", hidden: true },
      { ...seven[3], status: "Unpublished changes" },
    ],
  },
  play: async ({ canvasElement }) => {
    const rows = rowsOf(canvasElement);
    await expect(rows.map((row) => row.querySelector(".index-status")?.textContent ?? "")).toEqual(["", "", "Draft", "Unpublished changes"]);
    const dot = rows[3].querySelector<HTMLElement>(".index-status .editor-dot")!;
    await expect(dot).toHaveAttribute("aria-hidden", "true");
    // The dot is Publish's: the bar's own element, 10px, with a fill that is not the type's color.
    await expect(dot.getBoundingClientRect().width).toBe(10);
    await expect(getComputedStyle(dot).backgroundColor).not.toBe(getComputedStyle(dot).color);
    // On a hidden row the dot, the words and the arrow stay whole: only the number and the title dim.
    for (const part of [".index-status", ".index-status .editor-dot", ".index-way"]) await expect(getComputedStyle(rows[2].querySelector(part)!).opacity).toBe("1");
    await expect(getComputedStyle(rows[2].querySelector(".index-title")!).opacity).toBe("0.5");
    // From 768 the arrows end on one edge, words or none.
    if (window.innerWidth >= 768) {
      const ends = rows.map((row) => row.querySelector(".index-way")!.getBoundingClientRect().right);
      for (const end of ends) await expect(Math.abs(end - ends[0])).toBeLessThanOrEqual(1);
    }
    for (const row of rows) await expect(row.scrollWidth).toBeLessThanOrEqual(row.clientWidth);
  },
};

export const RowsMakingRoom: Story = {
  args: { rows: entries },
  play: async ({ canvas, canvasElement }) => {
    const rows = rowsOf(canvasElement);
    await hold(canvas.getByRole("button", { name: `Move ${entries[3].title}` }), () => rows[0].getBoundingClientRect().top + 2);
    const slot = `translateY(${rows[3].offsetHeight}px)`;
    await waitFor(() => expect(slides(canvasElement).filter((_, i) => i !== 3)).toEqual([slot, slot, slot, "", "", "", ""]));
    // They slide, by transform, over the pour, and the held row does not.
    const look = getComputedStyle(rows[0]);
    await expect(look.transitionProperty).toBe("transform");
    await expect(look.transitionDuration).toBe("0.32s");
    await expect(look.transitionTimingFunction).toBe("cubic-bezier(0.7, 0, 0.2, 1)");
    await expect(getComputedStyle(rows[3]).transitionDuration).toBe("0s");
  },
};

// A row held over the third row's middle: the rows between have moved and the rest have not. Esc slides them back, and nothing is reported.
export const MakeRoomThenCancel: Story = {
  play: async ({ canvas, canvasElement, args, userEvent }) => {
    const rows = rowsOf(canvasElement);
    const grip = canvas.getByRole("button", { name: "Move Atlas" });
    await hold(grip, () => middle(rows[2]) + 4);
    const slot = `translateY(-${rows[0].offsetHeight}px)`;
    await waitFor(() => expect(slides(canvasElement).slice(1)).toEqual([slot, slot, "", "", "", ""]));
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(slides(canvasElement)).toEqual(Array(7).fill("")));
    await expect(args.onMove).not.toHaveBeenCalled();
    await expect(grip).toHaveFocus();
    // A pointercancel puts them back the same way.
    await hold(grip, () => middle(rows[2]) + 4);
    await waitFor(() => expect(slides(canvasElement)[1]).toBe(slot));
    fireEvent.pointerCancel(grip, { pointerId: 1 });
    await waitFor(() => expect(slides(canvasElement)).toEqual(Array(7).fill("")));
    await expect(args.onMove).not.toHaveBeenCalled();
  },
};

// Let go over the top row while the rows are still sliding aside: one move, and no row jumps. Each row that made room is
// on screen where it was a moment before, and finishes its slide from there. The held row glides in.
export const ReleaseIntoSlot: Story = {
  args: { rows: entries },
  play: async ({ canvas, canvasElement, args }) => {
    const grip = canvas.getByRole("button", { name: `Move ${entries[3].title}` });
    const y = await hold(grip, () => rowsOf(canvasElement)[0].getBoundingClientRect().top + 2);
    await waitFor(() => expect(slides(canvasElement)[0]).not.toBe(""));
    const before = rowsOf(canvasElement);
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const sliding = (row: HTMLElement) => row.getAnimations().filter((a) => a instanceof CSSTransition && a.transitionProperty === "transform");
    // Still partway through the slide: it has not reached its slot.
    if (!reduced) await expect(sliding(before[0])).toHaveLength(1);
    const tops = before.map((row) => row.getBoundingClientRect().top);
    fireEvent.pointerUp(grip, { pointerId: 1, clientY: y });
    await expect(args.onMove).toHaveBeenCalledTimes(1);
    await expect(args.onMove).toHaveBeenCalledWith(3, 0);
    const rows = rowsOf(canvasElement);
    await expect(rows[0]).toHaveTextContent(entries[3].title);
    // Right after the reorder no row that made room has moved on screen, and the rows below the slot never did.
    if (!reduced)
      before.forEach((row, i) => {
        if (i !== 3) expect(Math.abs(row.getBoundingClientRect().top - tops[i])).toBeLessThanOrEqual(1);
      });
    if (reduced) return;
    // The held row glides in; every row finishes its own slide to nothing.
    await waitFor(() => expect(sliding(rows[0])).toHaveLength(1));
    await waitFor(() => expect(rows.flatMap(sliding)).toHaveLength(0), { timeout: 2000 });
    await expect(slides(canvasElement)).toEqual(Array(8).fill(""));
  },
};

// Under prefers-reduced-motion nothing glides: the rows step. A still cannot turn the setting on, so the rule is read out of the stylesheet.
export const ReducedMotion: Story = {
  play: async ({ canvas, canvasElement }) => {
    const rules = [...document.styleSheets]
      .flatMap((sheet) => [...sheet.cssRules])
      .filter((rule): rule is CSSMediaRule => rule instanceof CSSMediaRule && rule.conditionText.includes("prefers-reduced-motion"))
      .flatMap((media) => [...media.cssRules] as CSSStyleRule[]);
    await expect(rules.find((rule) => rule.selectorText === ".index-edit-row")?.style.transitionProperty).toBe("none");
    // The held row still follows the pointer, and the rows still make room, at once.
    await hold(canvas.getByRole("button", { name: "Move Field notes for researchers" }), () => middle(rowsOf(canvasElement)[3]) + 4);
    await waitFor(() => expect(slides(canvasElement)[2]).not.toBe(""));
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
    const dots = canvas.getByRole("button", { name: "More for Field notes for researchers" });
    await userEvent.click(dots);
    await userEvent.click(menuLine("Hide from the index"));
    await expect(args.onHide).toHaveBeenCalledTimes(1);
    await expect(args.onHide).toHaveBeenCalledWith("/work/field-notes", true);
    await expect(dots).toHaveFocus();
    canvas.getByRole("button", { name: "Move Field notes for researchers" }).focus();
    await userEvent.keyboard("{ArrowUp}");
    await expect(rowsOf(canvasElement)[0]).toHaveAttribute("data-hidden");
    await expect(rowsOf(canvasElement)[0]).toHaveTextContent("Field notes for researchers");
    await expect(status(canvasElement)).toHaveTextContent("Moved to 1 of 7");
  },
};

export const NewRowClosed: Story = {
  args: { rows: seven.slice(0, 2) },
  play: async ({ canvas, userEvent }) => {
    const add = canvas.getByRole("button", { name: NEW });
    await expect(getComputedStyle(add).borderTopStyle).toBe("dashed");
    // Focus put there by script draws nothing; reached with Tab, it trades its colors.
    const rest = getComputedStyle(add).backgroundColor;
    add.focus();
    await expect(add).toHaveFocus();
    await expect(getComputedStyle(add).backgroundColor).toBe(rest);
    await userEvent.tab({ shift: true });
    await userEvent.tab();
    expectFocusTrade(add, "--fg");
  },
};

export const NewRowOpen: Story = {
  args: { rows: seven.slice(0, 2) },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: NEW }));
    const field = canvas.getByRole("textbox", { name: "Case study title" });
    await expect(field).toHaveFocus();
    // The label is on the page, above the field, and it is what names it.
    const label = canvas.getByText("Case study title");
    await expect(label).toBeVisible();
    await expect(label.getBoundingClientRect().top).toBeLessThan(field.getBoundingClientRect().top);
    await expect(field.closest("label")).toBe(label);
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

// The 71-character title wraps in its row, and the dots stay inside the viewport and clear of the title.
export const LongestString: Story = {
  args: { rows: [longestTitle, shortestTitle].map((row) => ({ ...row, id: row.href })) },
  play: async ({ canvasElement }) => {
    const [first] = rowsOf(canvasElement);
    const eye = first.querySelector(".index-edit-more")!.getBoundingClientRect();
    const title = first.querySelector(".index-title")!.getBoundingClientRect();
    await expect(eye.right).toBeLessThanOrEqual(window.innerWidth);
    await expect(title.right).toBeLessThanOrEqual(eye.left);
    await expect(eye.width).toBeGreaterThanOrEqual(44);
    await expect(eye.height).toBeGreaterThanOrEqual(44);
    await expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(window.innerWidth);
  },
};
