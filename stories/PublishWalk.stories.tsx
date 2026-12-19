import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, fn, userEvent, waitFor } from "storybook/test";
import { StatusChip } from "@/components/editor/PointerMenu";
import { PublishWalk, type WalkMode, type WalkProblem } from "@/components/editor/PublishWalk";

// Stands in for the chip's parent, as /edit wires it: the walk is the status chip's child, so it is the bar's alert line.
const onChip = fn();
const five: WalkProblem[] = [
  { id: "cover", where: "Cover", fix: "No picture yet. Click it and choose a file.", done: false },
  { id: "b2", where: "Image, block 2", fix: "No picture yet. Click it and choose a file.", done: false },
  { id: "b3", where: "Video, block 3", fix: "No Vimeo link yet. Paste one in Settings.", done: false },
  { id: "b4", where: "Before / after, block 4", fix: "The before picture is missing. Choose it in Settings.", done: false },
  { id: "b5", where: "Figma embed, block 5", fix: "No Figma link yet. Paste one in Settings.", done: false },
];
const fixed = (count: number) => five.map((problem, index) => ({ ...problem, done: index < count }));
const twelve: WalkProblem[] = Array.from({ length: 12 }, (_, index) => ({ ...five[1], id: `b${index + 2}`, where: `Image, block ${index + 2}` }));

const meta = {
  title: "Editor/PublishWalk",
  component: PublishWalk,
  parameters: { layout: "fullscreen" },
  args: { problems: five, at: 0, mode: "one", onGo: fn(), onNext: fn(), onBack: fn(), onMode: fn(), onEnd: fn() },
  render: (args) => (
    <StatusChip status="unpublished" toolsOpen onAction={onChip}>
      <PublishWalk {...args} />
    </StatusChip>
  ),
} satisfies Meta<typeof PublishWalk>;

export default meta;
type Story = StoryObj<typeof meta>;

const names = (root: HTMLElement) => [...root.querySelectorAll(".editor-walk button")].map((button) => button.textContent);

export const First: Story = {
  play: async ({ canvas, canvasElement, args }) => {
    const walk = canvasElement.querySelector<HTMLElement>(".editor-walk")!;
    await expect(walk).toHaveAttribute("role", "alert");
    await expect(walk).toHaveTextContent("1 of 5 · Cover");
    await expect(walk).toHaveTextContent("No picture yet. Click it and choose a file.");
    // Nothing is behind the first one.
    await expect(names(canvasElement)).toEqual(["Next", "Show all"]);
    await userEvent.click(canvas.getByRole("button", { name: "Next" }));
    await expect(args.onNext).toHaveBeenCalledTimes(1);
    // The walk is the bar's own line: one surface, no gap, flush on the bar.
    const bar = canvasElement.querySelector(".editor-bar")!;
    await expect(Math.round(walk.getBoundingClientRect().bottom)).toBe(Math.round(bar.getBoundingClientRect().top));
    await document.fonts.ready;
    await expect(Math.abs(walk.getBoundingClientRect().right - bar.getBoundingClientRect().right)).toBeLessThan(0.5);
    await expect(Math.abs(walk.getBoundingClientRect().left - bar.getBoundingClientRect().left)).toBeLessThan(0.5);
    // Esc inside the walk ends it and never reaches the chip, where it would leave edit mode.
    canvas.getByRole("button", { name: "Show all" }).focus();
    await userEvent.keyboard("{Escape}");
    await expect(args.onEnd).toHaveBeenCalledTimes(1);
    await expect(onChip).not.toHaveBeenCalled();
  },
};

export const Middle: Story = {
  args: { problems: fixed(1), at: 1 },
  play: async ({ canvas, canvasElement, args }) => {
    await expect(canvasElement.querySelector(".editor-walk")).toHaveTextContent("2 of 5 · Image, block 2");
    await expect(names(canvasElement)).toEqual(["Back", "Next", "Show all"]);
    for (const button of canvasElement.querySelectorAll(".editor-walk button")) await expect(button.getBoundingClientRect().height).toBeGreaterThanOrEqual(44);
    await userEvent.click(canvas.getByRole("button", { name: "Back" }));
    await expect(args.onBack).toHaveBeenCalledTimes(1);
    await userEvent.click(canvas.getByRole("button", { name: "Show all" }));
    await expect(args.onMode).toHaveBeenCalledWith("all");
  },
};

// The beat between a fix and the walk moving on: the place stays named, and its instruction gives way to the news.
export const JustFixed: Story = {
  args: { problems: fixed(2), at: 1 },
  play: async ({ canvasElement }) => {
    const walk = canvasElement.querySelector(".editor-walk")!;
    await expect(walk).toHaveTextContent("2 of 5 · Image, block 2");
    await expect(walk).toHaveTextContent("Fixed.");
    await expect(walk).not.toHaveTextContent("No picture yet");
  },
};

export const Last: Story = {
  args: { problems: fixed(4), at: 4 },
  play: async ({ canvasElement }) => {
    await expect(names(canvasElement)).toEqual(["Back", "Show all"]);
  },
};

export const ShowAll: Story = {
  args: { problems: fixed(2), at: 2, mode: "all" },
  play: async ({ canvas, canvasElement, args }) => {
    const walk = canvasElement.querySelector(".editor-walk")!;
    await expect(walk).toHaveTextContent("5 things to fix · 2 done");
    // The fixed two fold into the count. What is left is listed, each line a control, the walk's own marked.
    const rows = [...canvasElement.querySelectorAll<HTMLElement>(".editor-walk-row")];
    await expect(rows.map((row) => row.textContent)).toEqual([
      "Video, block 3 · No Vimeo link yet. Paste one in Settings.",
      "Before / after, block 4 · The before picture is missing. Choose it in Settings.",
      "Figma embed, block 5 · No Figma link yet. Paste one in Settings.",
    ]);
    await expect(rows.map((row) => row.getAttribute("aria-current"))).toEqual(["step", null, null]);
    await expect(getComputedStyle(rows[0]).fontWeight).toBe("700");
    await expect(getComputedStyle(rows[1]).fontWeight).toBe("400");
    for (const row of rows) await expect(row.getBoundingClientRect().height).toBeGreaterThanOrEqual(44);
    // A line answers with its place in the whole list, not in what is left.
    await userEvent.click(rows[2]);
    await expect(args.onGo).toHaveBeenCalledWith(4);
    await userEvent.click(canvas.getByRole("button", { name: "One at a time" }));
    await expect(args.onMode).toHaveBeenCalledWith("one");
  },
};

export const ShowAllNoneFixed: Story = {
  args: { mode: "all" },
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelector(".editor-walk strong")!.textContent).toBe("5 things to fix");
    await expect(canvasElement.querySelectorAll(".editor-walk-row")).toHaveLength(5);
  },
};

// Twelve open: the list takes a third of the window at most and scrolls inside itself, and the bar stays put under it.
export const ShowAllLong: Story = {
  args: { problems: twelve, at: 9, mode: "all" },
  play: async ({ canvasElement }) => {
    const list = canvasElement.querySelector<HTMLElement>(".editor-walk-list")!;
    await expect(list.scrollHeight).toBeGreaterThan(list.clientHeight);
    await expect(list.clientHeight).toBeLessThanOrEqual(Math.ceil(window.innerHeight * 0.34));
    await expect(canvasElement.querySelector(".editor-walk")!.getBoundingClientRect().top).toBeGreaterThanOrEqual(8);
  },
};

export const AllFixed: Story = {
  args: { problems: fixed(5), at: 4 },
  play: async ({ canvasElement }) => {
    const walk = canvasElement.querySelector(".editor-walk")!;
    await expect(walk.textContent).toBe("All 5 fixed. Ready to publish.");
    // The bar's own Publish is the action: the walk offers none.
    await expect(names(canvasElement)).toEqual([]);
  },
};

// Local state, as the editor would hold it: Next and Back move, a line of the list goes there one at a time, Fix marks the
// current one done and moves on to the next open one.
function Stateful() {
  const [problems, setProblems] = useState(five);
  const [at, setAt] = useState(0);
  const [mode, setMode] = useState<WalkMode>("one");
  const [open, setOpen] = useState(true);
  const fix = () => {
    const next = problems.map((problem, index) => (index === at ? { ...problem, done: true } : problem));
    setProblems(next);
    const on = next.findIndex((problem, index) => index > at && !problem.done);
    if (on >= 0) setAt(on);
  };
  return (
    <>
      <button type="button" onClick={fix}>
        Fix this one
      </button>
      <StatusChip status="unpublished" toolsOpen onAction={onChip}>
        {open && (
          <PublishWalk
            problems={problems}
            at={at}
            mode={mode}
            onGo={(index) => {
              setAt(index);
              setMode("one");
            }}
            onNext={() => setAt(at + 1)}
            onBack={() => setAt(at - 1)}
            onMode={setMode}
            onEnd={() => setOpen(false)}
          />
        )}
      </StatusChip>
    </>
  );
}

export const Walked: Story = {
  render: () => <Stateful />,
  play: async ({ canvas, canvasElement }) => {
    const walk = () => canvasElement.querySelector(".editor-walk");
    // Next keeps focus as Back arrives beside it, so the keyboard can keep walking.
    const next = canvas.getByRole("button", { name: "Next" });
    next.focus();
    await userEvent.keyboard("{Enter}");
    await expect(walk()).toHaveTextContent("2 of 5 · Image, block 2");
    await expect(canvas.getByRole("button", { name: "Next" })).toHaveFocus();
    // Show all hands focus to the line the walk is on; One at a time hands it back to Show all.
    await userEvent.click(canvas.getByRole("button", { name: "Show all" }));
    await waitFor(() => expect(canvasElement.querySelector('[aria-current="step"]')).toHaveFocus());
    await userEvent.click(canvas.getByRole("button", { name: "One at a time" }));
    await waitFor(() => expect(canvas.getByRole("button", { name: "Show all" })).toHaveFocus());
    // A fix moves on; a line of the list jumps.
    await userEvent.click(canvas.getByRole("button", { name: "Fix this one" }));
    await expect(walk()).toHaveTextContent("3 of 5 · Video, block 3");
    await userEvent.click(canvas.getByRole("button", { name: "Show all" }));
    await expect(walk()).toHaveTextContent("5 things to fix · 1 done");
    await userEvent.click(canvas.getByRole("button", { name: /Figma embed, block 5/ }));
    await expect(walk()).toHaveTextContent("5 of 5 · Figma embed, block 5");
    // Esc ends it.
    canvas.getByRole("button", { name: "Show all" }).focus();
    await userEvent.keyboard("{Escape}");
    await expect(walk()).toBeNull();
  },
};
