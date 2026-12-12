import { useState, type ComponentProps } from "react";
import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, fn, waitFor } from "storybook/test";
import { CaseStudyHeader } from "@/components/blocks/CaseStudyHeader";
import { Divider } from "@/components/blocks/Divider";
import { Image as ImageBlock } from "@/components/blocks/Image";
import { RichText } from "@/components/blocks/RichText";
import { AddBlockLine } from "@/components/editor/AddBlockLine";
import { BlockFrame, type Columns } from "@/components/editor/BlockFrame";
import { renderRichText, type RichTextDoc } from "@/lib/puck/rich-text";
import { sampleDivider, sampleHeader, sampleImage, stress } from "./fixtures";
import { caseStudyFrame } from "./frame";
import { expectFocusRing } from "./focus-ring";
import { loadAllImages } from "./measure";

type Props = Omit<ComponentProps<typeof BlockFrame>, "children"> & { wall?: boolean; title?: string };

// Stands in for the page that holds the frame: it keeps the selection and the columns the frame reports back.
function Framed({ wall = false, title = sampleHeader.title, selected = false, start, span, onSelect, onDeselect, onResize, ...rest }: Props) {
  const [on, setOn] = useState(selected);
  const [columns, setColumns] = useState<Columns | undefined>(start && span ? { start, span } : undefined);
  return (
    <BlockFrame
      {...rest}
      {...columns}
      selected={on}
      onSelect={() => {
        onSelect();
        setOn(true);
      }}
      onDeselect={() => {
        onDeselect?.();
        setOn(false);
      }}
      onResize={(next) => {
        onResize(next);
        setColumns(next);
      }}
    >
      {wall ? (
        <CaseStudyHeader
          title={title}
          client={sampleHeader.client}
          role={sampleHeader.role}
          year={sampleHeader.year}
          summary={renderRichText(sampleHeader.summary)}
          cover={sampleHeader.cover}
        />
      ) : (
        <ImageBlock {...sampleImage} size="wide" />
      )}
    </BlockFrame>
  );
}

const meta = {
  title: "Editor/BlockFrame",
  component: Framed,
  parameters: { layout: "fullscreen" },
  decorators: [caseStudyFrame],
  args: { onSelect: fn(), onDeselect: fn(), onResize: fn(), onMove: fn(), onDragStart: fn(), onDrag: fn(), onDragEnd: fn() },
} satisfies Meta<typeof Framed>;

export default meta;
type Story = StoryObj<typeof meta>;

const WIDE = () => window.innerWidth >= 768;

// The article is the 12 columns: an edge is on a seam when it is a whole number of columns from its left.
const grid = (root: HTMLElement) => {
  const article = root.querySelector("article")!.getBoundingClientRect();
  return { left: article.left, column: article.width / 12 };
};
const seamOf = (root: HTMLElement, x: number) => (x - grid(root).left) / grid(root).column;
// The frame's border box is 2px outside the block, so its padding box is the block's own.
const edges = (root: HTMLElement) => {
  const box = root.querySelector(".editor-frame")!.getBoundingClientRect();
  return [seamOf(root, box.left + 2), seamOf(root, box.right - 2)];
};
const expectOnSeams = (root: HTMLElement) => {
  for (const seam of edges(root)) expect(Math.abs(seam - Math.round(seam)) * grid(root).column).toBeLessThanOrEqual(1);
};
// The wrapper holds two status lines: the block's name and "selected", then the columns.
const announced = (root: HTMLElement) => root.querySelectorAll(".editor-block > [role=status]")[1].textContent;

// No frame: the block keeps its public layout until it is pressed. Its one control is the frame's Tab stop.
export const Default: Story = {
  play: async ({ canvasElement, canvas }) => {
    await loadAllImages(canvasElement);
    await expect(canvasElement.querySelector(".editor-frame")).toBeNull();
    await expect(canvas.getAllByRole("button")).toHaveLength(1);
    await expect(canvas.getByRole("button", { name: "Block" })).not.toHaveAttribute("aria-pressed");
  },
};

// Criterion 52: Tab reaches the frame, Enter selects the block and focus stays on the frame, Esc deselects it and focus is back
// on the frame. The first Tab stop is the frame's, ahead of the points.
export const KeyboardSelect: Story = {
  play: async ({ canvasElement, canvas, userEvent, args }) => {
    await loadAllImages(canvasElement);
    await userEvent.tab();
    const stop = canvas.getByRole("button", { name: "Block" });
    await expectFocusRing(stop, stop, "--fg");
    await userEvent.keyboard("{Enter}");
    await expect(args.onSelect).toHaveBeenCalledTimes(1);
    await expect(canvasElement.querySelector(".editor-frame")).not.toBeNull();
    await expect(stop).toHaveFocus();
    await expect(stop).not.toHaveAttribute("aria-pressed");
    // The line mounts empty with the frame and is filled a frame later, so a screen reader hears it arrive.
    await waitFor(() => expect(canvasElement.querySelectorAll(".editor-block > [role=status]")[0].textContent).toBe("Block selected"));
    if (WIDE()) {
      await userEvent.tab();
      await expect(canvas.getByRole("button", { name: "Move block" })).toHaveFocus();
      await userEvent.tab({ shift: true });
    }
    await userEvent.keyboard("{Escape}");
    await expect(args.onDeselect).toHaveBeenCalledTimes(1);
    await expect(canvasElement.querySelector(".editor-frame")).toBeNull();
    await expect(stop).toHaveFocus();
    await userEvent.keyboard(" ");
    await expect(args.onSelect).toHaveBeenCalledTimes(2);
    await expect(canvasElement.querySelector(".editor-frame")).not.toBeNull();
  },
};

// Pressing the block selects it. A press anywhere else on the wrapper does not.
export const SelectByClick: Story = {
  play: async ({ canvasElement, canvas, userEvent, args }) => {
    await loadAllImages(canvasElement);
    await userEvent.click(canvas.getByRole("img"));
    await expect(args.onSelect).toHaveBeenCalledTimes(1);
    await expect(canvasElement.querySelector(".editor-frame")).not.toBeNull();
  },
};

// A selected block: a 2px --fg outline outside it with a 1px --ground line outside that, a handle on its left edge and four
// corner points. Under 768 only the outline shows: the block is full width and the handle and points are not rendered.
export const Selected: Story = {
  args: { selected: true },
  play: async ({ canvasElement, canvas }) => {
    await loadAllImages(canvasElement);
    const frame = canvasElement.querySelector<HTMLElement>(".editor-frame")!;
    const style = getComputedStyle(frame);
    const probe = (token: string) => {
      const span = document.body.appendChild(document.createElement("span"));
      span.style.color = `var(${token})`;
      const { color } = getComputedStyle(span);
      span.remove();
      return color;
    };
    await expect([style.borderTopWidth, style.borderTopStyle, style.borderTopColor]).toEqual(["2px", "solid", probe("--fg")]);
    await expect([style.outlineWidth, style.outlineStyle, style.outlineColor]).toEqual(["1px", "solid", probe("--ground")]);
    // The frame's padding box is the block's own box, and it sets no height of its own.
    const block = canvasElement.querySelector(".block-image")!.getBoundingClientRect();
    const box = frame.getBoundingClientRect();
    await expect([box.left + 2, box.top + 2, box.width - 4, box.height - 4]).toEqual([block.left, block.top, block.width, block.height]);
    await expect(canvas.queryAllByRole("button")).toHaveLength(WIDE() ? 6 : 1);
    if (WIDE()) await expect(canvas.getByRole("button", { name: "Move block" })).toBeVisible();
  },
};

// Under 768 the block is full width with no points and no handle, even when it was set to fewer columns.
export const Stacked: Story = {
  args: { selected: true, start: 2, span: 6 },
  play: async ({ canvasElement, canvas }) => {
    await loadAllImages(canvasElement);
    if (WIDE()) {
      await expect(edges(canvasElement).map(Math.round)).toEqual([1, 7]);
      return;
    }
    await expect(canvas.queryAllByRole("button")).toHaveLength(1);
    await expect(edges(canvasElement).map(Math.round)).toEqual([0, 12]);
  },
};

export const OnHeaderWall: Story = {
  args: { selected: true, wall: true },
  play: async ({ canvasElement }) => {
    await loadAllImages(canvasElement);
    const wall = canvasElement.querySelector("h1")!.getBoundingClientRect();
    const frame = canvasElement.querySelector(".editor-frame")!.getBoundingClientRect();
    // The outline is outside the wall and never covers its title.
    await expect(frame.left + 2).toBeLessThanOrEqual(wall.left + 1);
    await expect(frame.right - 2).toBeGreaterThanOrEqual(wall.right - 1);
  },
};

// A real pointer on the block. The frame has no look of its own under the pointer (the points and the handle are marks, not
// controls that trade colors), so this shows the frame as it is. Under 768 it has no points, so the block takes the pointer.
export const Hover: Story = {
  args: { selected: true },
  parameters: { harness: { hover: ".block-image" } },
};

export const Focus: Story = {
  args: { selected: true },
  play: async ({ canvas, userEvent }) => {
    await userEvent.tab();
    await expectFocusRing(canvas.getByRole("button", { name: "Block" }));
    if (!WIDE()) return;
    await userEvent.tab();
    await expectFocusRing(canvas.getByRole("button", { name: "Move block" }));
    await userEvent.tab();
    const point = canvas.getAllByRole("button", { name: "Resize left edge" })[0];
    await expectFocusRing(point);
    // The block is at the top of the page: the focused top point and its ring (2px, 2px off) stay on the canvas.
    await expect(point.getBoundingClientRect().top).toBeGreaterThanOrEqual(4);
  },
};

// A point held down. It has no pressed look: the frame is what it was, and nothing fires until the pointer moves.
export const Active: Story = {
  args: { selected: true },
  parameters: { harness: { hover: false } },
  play: async ({ canvas, userEvent, args }) => {
    if (!WIDE()) return;
    await userEvent.pointer({ keys: "[MouseLeft>]", target: canvas.getAllByRole("button", { name: "Resize right edge" })[0] });
    await expect(args.onResize).not.toHaveBeenCalled();
  },
};

// The right point stepped by the keyboard: the outline moves one column at a time, from seam to seam.
export const Resizing: Story = {
  args: { selected: true },
  play: async ({ canvasElement, canvas, userEvent, args }) => {
    await loadAllImages(canvasElement);
    if (!WIDE()) return;
    const right = canvas.getAllByRole("button", { name: "Resize right edge" })[0];
    right.focus();
    const before = edges(canvasElement);
    await userEvent.keyboard("{ArrowLeft}");
    await waitFor(() => expect(args.onResize).toHaveBeenCalledWith({ start: 1, span: Math.round(before[1] - before[0]) - 1 }));
    // The outline now ends one seam in, and the point keeps focus.
    await waitFor(() => expect(Math.round(edges(canvasElement)[1])).toBe(Math.round(before[1]) - 1));
    expectOnSeams(canvasElement);
    await expect(right).toHaveFocus();
    await waitFor(() => expect(announced(canvasElement)).toBe(`Columns 1 to ${Math.round(before[1]) - 1} of 12`));
  },
};

// Left and Right move the focused edge one column and say where it is now. Never under 2 columns, never past the grid.
export const KeyboardLimits: Story = {
  args: { selected: true, start: 1, span: 3 },
  play: async ({ canvasElement, canvas, userEvent, args }) => {
    await loadAllImages(canvasElement);
    if (!WIDE()) return;
    const [left, right] = [canvas.getAllByRole("button", { name: "Resize left edge" })[0], canvas.getAllByRole("button", { name: "Resize right edge" })[0]];
    left.focus();
    await userEvent.keyboard("{ArrowLeft}");
    await expect(args.onResize).not.toHaveBeenCalled();
    await userEvent.keyboard("{ArrowRight}");
    await waitFor(() => expect(announced(canvasElement)).toBe("Columns 2 to 3 of 12"));
    await expect(args.onResize).toHaveBeenLastCalledWith({ start: 2, span: 2 });
    // At 2 columns the left edge goes no further.
    await userEvent.keyboard("{ArrowRight}");
    await expect(args.onResize).toHaveBeenCalledTimes(1);
    right.focus();
    await userEvent.keyboard("{ArrowLeft}");
    await expect(args.onResize).toHaveBeenCalledTimes(1);
    for (let step = 0; step < 12; step++) await userEvent.keyboard("{ArrowRight}");
    await waitFor(() => expect(announced(canvasElement)).toBe("Columns 2 to 12 of 12"));
    expectOnSeams(canvasElement);
  },
};

// A pointer drag on a point steps the outline to the seam nearest the pointer, and the handle reports the drag.
export const PointerDrag: Story = {
  args: { selected: true },
  play: async ({ canvasElement, canvas, userEvent, args }) => {
    await loadAllImages(canvasElement);
    if (!WIDE()) return;
    const { left, column } = grid(canvasElement);
    const point = canvas.getAllByRole("button", { name: "Resize right edge" })[0];
    await userEvent.pointer([{ keys: "[MouseLeft>]", target: point }, { target: point, coords: { clientX: left + column * 6.4, clientY: 60 } }]);
    await waitFor(() => expect(args.onResize).toHaveBeenLastCalledWith({ start: 1, span: 6 }));
    expectOnSeams(canvasElement);
    await userEvent.pointer({ keys: "[/MouseLeft]" });
    const handle = canvas.getByRole("button", { name: "Move block" });
    const at = handle.getBoundingClientRect();
    await userEvent.pointer([{ keys: "[MouseLeft>]", target: handle }, { target: handle, coords: { clientX: at.left + 5, clientY: at.top + 80 } }, { keys: "[/MouseLeft]" }]);
    await expect(args.onDragStart).toHaveBeenCalledTimes(1);
    await expect(args.onDrag).toHaveBeenCalled();
    await expect(args.onDragEnd).toHaveBeenCalledTimes(1);
  },
};

// On the handle, Up and Down ask to move the block.
export const HandleKeys: Story = {
  args: { selected: true },
  play: async ({ canvas, userEvent, args }) => {
    if (!WIDE()) return;
    canvas.getByRole("button", { name: "Move block" }).focus();
    await userEvent.keyboard("{ArrowUp}{ArrowDown}");
    await expect(args.onMove).toHaveBeenNthCalledWith(1, "up");
    await expect(args.onMove).toHaveBeenNthCalledWith(2, "down");
  },
};

// The 71-character title on the wall, selected: the outline wraps the wall as it grows.
export const LongestString: Story = {
  args: { selected: true, wall: true, title: stress.title },
};

// Editor polish 1: a divider, a 6px rule, selected. The handle wins over the points: a press anywhere on its tab finds the
// handle. The divider's Tab stop is a 44px band centred on the rule, and a press on the band selects it.
// A divider's room above it folds into the gap, so framed blocks sit above and below it as on the edit page, each with
// its add line: the lines above and below the rule reach into the divider's band, and the band must still win.
const idle = { selected: false, onSelect: () => {}, onResize: () => {}, onMove: () => {}, onDragStart: () => {}, onDrag: () => {}, onDragEnd: () => {} };
const FramedDivider = (args: Props) => (
  <>
    <BlockFrame {...idle} label="Image" after={<AddBlockLine onAdd={() => {}} />}>
      <ImageBlock {...sampleImage} size="inline" />
    </BlockFrame>
    <BlockFrame {...args} label="Divider" after={<AddBlockLine onAdd={() => {}} />}>
      <Divider {...sampleDivider} />
    </BlockFrame>
    <BlockFrame {...idle} label="Image below" after={<AddBlockLine onAdd={() => {}} />}>
      <ImageBlock {...sampleImage} size="inline" />
    </BlockFrame>
  </>
);

export const ShortBlockSelected: Story = {
  args: { selected: true },
  render: (args) => <FramedDivider {...args} />,
  play: async ({ canvasElement }) => {
    await loadAllImages(canvasElement);
    const stop = canvasElement.querySelector('.editor-pick[aria-label="Divider"]')!.getBoundingClientRect();
    await expect(Math.round(stop.height)).toBe(44);
    if (!WIDE()) return;
    const handle = canvasElement.querySelector(".editor-handle")!;
    const tab = handle.getBoundingClientRect();
    // The tab is drawn 24 by 36px, 10px in from the hit area's left and 4px down. It grabs from its left edge to the column
    // the left points' dots stand in (12px out from the block edge, 25px into the hit area), top to bottom.
    for (const [x, y] of [[tab.left + 11, tab.top + 5], [tab.left + 24, tab.top + 5], [tab.left + 11, tab.top + 39], [tab.left + 24, tab.top + 39]]) {
      await expect(document.elementFromPoint(x, y)?.closest(".editor-handle"), `handle at ${x},${y}`).toBe(handle);
    }
  },
};

// A one-line Text block, selected: its left points' hit areas reach into the handle's from above and below. A press at
// either left point's centre, or on its dot's left edge 12px out from the block edge, lands on a left edge point (on a
// block this short the two overlap each other, and both move the left edge), while the tab grabs left of that column.
const leftEdge = (x: number, y: number) => document.elementFromPoint(x, y)?.closest(".editor-point")?.getAttribute("aria-label");
const oneLine: RichTextDoc = { type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "One line of text." }] }] };
const FramedLine = (args: Props) => (
  <BlockFrame {...args} label="Text">
    <RichText doc={oneLine} />
  </BlockFrame>
);
const leftPoint = (root: HTMLElement, corner: "tl" | "bl") => root.querySelector<HTMLElement>(`.editor-point[data-corner="${corner}"]`)!;
const middle = (el: Element) => {
  const box = el.getBoundingClientRect();
  return [box.left + box.width / 2, box.top + box.height / 2] as const;
};

export const OneLineSelected: Story = {
  args: { selected: true },
  render: (args) => <FramedLine {...args} />,
  play: async ({ canvasElement }) => {
    if (!WIDE()) return;
    const block = canvasElement.querySelector(".editor-frame")!.getBoundingClientRect();
    await expect(block.height).toBeLessThan(76);
    for (const corner of ["tl", "bl"] as const) {
      const point = leftPoint(canvasElement, corner);
      const [x, y] = middle(point);
      await expect(leftEdge(x, y), `${corner} at its centre`).toBe("Resize left edge");
      await expect(leftEdge(block.left + 2 - 11, y), `${corner} at its dot's left edge`).toBe("Resize left edge");
    }
    const handle = canvasElement.querySelector(".editor-handle")!;
    const tab = handle.getBoundingClientRect();
    await expect(document.elementFromPoint(tab.left + 12, tab.top + 22)?.closest(".editor-handle"), "tab, left half").toBe(handle);
  },
};

// The same line: a pointer drag from the centre of the left edge point, as a person aims at it, moves the left edge one
// column. The press goes to whatever is under that spot, so this fails if the handle lies over the point's centre.
export const OneLineResize: Story = {
  args: { selected: true, start: 2, span: 8 },
  render: (args) => <FramedLine {...args} />,
  play: async ({ canvasElement, userEvent, args }) => {
    if (!WIDE()) return;
    const point = leftPoint(canvasElement, "tl");
    const [x, y] = middle(point);
    await expect(leftEdge(x, y)).toBe("Resize left edge");
    const hit = document.elementFromPoint(x, y) as HTMLElement;
    const { column } = grid(canvasElement);
    await userEvent.pointer([{ keys: "[MouseLeft>]", target: hit, coords: { clientX: x, clientY: y } }, { target: hit, coords: { clientX: x + column, clientY: y } }, { keys: "[/MouseLeft]" }]);
    await waitFor(() => expect(args.onResize).toHaveBeenCalledWith(expect.objectContaining({ start: 3 })));
  },
};

// The same divider, not selected. Every "+" around it, shown or not, takes a press at its centre: the band never covers one.
// Off the "+"s, the band lies over the add lines' gaps above and below the rule, and a press on it selects the divider.
export const ShortBlockPress: Story = {
  render: (args) => <FramedDivider {...args} />,
  play: async ({ canvasElement, userEvent, args }) => {
    await loadAllImages(canvasElement);
    for (const plus of canvasElement.querySelectorAll<HTMLElement>(".editor-add-btn")) {
      plus.scrollIntoView({ block: "center" });
      const at = plus.getBoundingClientRect();
      await expect(document.elementFromPoint(at.left + at.width / 2, at.top + at.height / 2)?.closest(".editor-add-btn"), "a + at its centre").toBe(plus);
    }
    const band = canvasElement.querySelector('.editor-pick[aria-label="Divider"]')!;
    band.scrollIntoView({ block: "center" });
    const rule = canvasElement.querySelector(".divider")!.getBoundingClientRect();
    // Clear of the "+" column in the middle and of a selected frame's points at the ends.
    const x = rule.left + Math.min(80, rule.width / 4);
    for (const y of [rule.top - 12, rule.top + rule.height / 2, rule.bottom + 12]) {
      await expect(document.elementFromPoint(x, y), `band at ${Math.round(y)}`).toBe(band);
    }
    await userEvent.click(document.elementFromPoint(x, rule.top - 12)!);
    await expect(args.onSelect).toHaveBeenCalledTimes(1);
  },
};
