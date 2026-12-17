import { useState, type ComponentProps, type ReactNode } from "react";
import { createPortal } from "react-dom";
import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, fn, mocked, waitFor } from "storybook/test";
import { CaseStudyHeader } from "@/components/blocks/CaseStudyHeader";
import { Divider } from "@/components/blocks/Divider";
import { Image as ImageBlock } from "@/components/blocks/Image";
import { RichText } from "@/components/blocks/RichText";
import { AddBlockLine } from "@/components/editor/AddBlockLine";
import { BlockFrame, type Columns } from "@/components/editor/BlockFrame";
import { renderRichText, type RichTextDoc } from "@/lib/puck/rich-text";
import { archivoItalic } from "../app/fonts/italic";
import { sampleDivider, sampleHeader, sampleImage, stress } from "./fixtures";
import { caseStudyFrame } from "./frame";
import { tokenColor } from "./focus-ring";
import { loadAllImages } from "./measure";

// A frame that is not fixed: the one that reports its resizes, moves and drags.
type Props = Omit<Extract<ComponentProps<typeof BlockFrame>, { fixed?: false; onMove: (direction: "up") => void }>, "children" | "fixed"> & { headline?: boolean; title?: string };

// Stands in for the page that holds the frame: it keeps the selection and the columns the frame reports back.
function Framed({ headline = false, title = sampleHeader.title, selected = false, start, span, onSelect, onDeselect, onResize, ...rest }: Props) {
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
        onResize?.(next);
        setColumns(next);
      }}
    >
      {headline ? (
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
// The handle and the points draw their mark in a pseudo-element, which trades its two colors with focus.
const expectMarkTraded = async (el: HTMLElement, mark: "::before" | "::after") => {
  await expect(el).toHaveFocus();
  await expect(getComputedStyle(el).outlineStyle).toBe("none");
  await expect(getComputedStyle(el, mark).backgroundColor).toBe(tokenColor("--ground"));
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
    // The line a block wears under the pointer.
    const line = getComputedStyle(stop);
    await expect([line.outlineStyle, line.outlineWidth, line.outlineOffset]).toEqual(["dashed", "1px", "-1px"]);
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

export const OnHeadline: Story = {
  args: { selected: true, headline: true },
  play: async ({ canvasElement }) => {
    await loadAllImages(canvasElement);
    const title = canvasElement.querySelector("h1")!.getBoundingClientRect();
    const frame = canvasElement.querySelector(".editor-frame")!.getBoundingClientRect();
    // The outline is outside the header and never covers the headline.
    await expect(frame.left + 2).toBeLessThanOrEqual(title.left + 1);
    await expect(frame.right - 2).toBeGreaterThanOrEqual(title.right - 1);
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
    // Selected, the block has its frame and no second line.
    const stop = canvas.getByRole("button", { name: "Block" });
    await expect(stop).toHaveFocus();
    await expect(getComputedStyle(stop).outlineStyle).toBe("none");
    if (!WIDE()) return;
    await userEvent.tab();
    await expectMarkTraded(canvas.getByRole("button", { name: "Move block" }), "::before");
    await userEvent.tab();
    const point = canvas.getAllByRole("button", { name: "Resize left edge" })[0];
    await expectMarkTraded(point, "::after");
    // The block is at the top of the page: the focused top point stays on the canvas.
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

// The 71-character title in the header, selected: the outline wraps the header as it grows.
export const LongestString: Story = {
  args: { selected: true, headline: true, title: stress.title },
};

// Editor polish 1: a divider, a 6px rule, selected. The handle wins over the points: a press anywhere on its tab finds the
// handle. The divider's Tab stop is its whole box, the rule and its room, and a press on the band at its middle selects it.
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
    await expect(Math.round(stop.height)).toBe(2 * sampleDivider.space + 6);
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
    const middle = rule.top + rule.height / 2;
    for (const y of [middle - 15, middle, middle + 15]) {
      await expect(document.elementFromPoint(x, y), `band at ${Math.round(y)}`).toBe(band);
    }
    await userEvent.setup({ pointerEventsCheck: 0 }).click(document.elementFromPoint(x, middle - 15)!);
    await expect(args.onSelect).toHaveBeenCalledTimes(1);
  },
};

// Editor polish 2, criterion 1: Tab from the handle lands on the four points in turn, top left, bottom left, top right, bottom
// right. An arrow key on a bottom point moves the same edge as the top point on its side, and focus stays on the point.
export const BottomPointFocus: Story = {
  args: { selected: true, start: 2, span: 8 },
  play: async ({ canvasElement, canvas, userEvent, args }) => {
    await loadAllImages(canvasElement);
    if (!WIDE()) return;
    canvas.getByRole("button", { name: "Move block" }).focus();
    const order: (string | undefined)[] = [];
    for (let step = 0; step < 4; step++) {
      await userEvent.tab();
      order.push((document.activeElement as HTMLElement).dataset.corner);
    }
    await expect(order).toEqual(["tl", "bl", "tr", "br"]);
    await userEvent.tab({ shift: true });
    await userEvent.tab({ shift: true });
    const bottomLeft = leftPoint(canvasElement, "bl");
    await expectMarkTraded(bottomLeft, "::after");
    await userEvent.keyboard("{ArrowRight}");
    await waitFor(() => expect(args.onResize).toHaveBeenLastCalledWith({ start: 3, span: 7 }));
    await expect(bottomLeft).toHaveFocus();
    await waitFor(() => expect(announced(canvasElement)).toBe("Columns 3 to 9 of 12"));
    // The bottom point on the right side moves the right edge.
    canvas.getAllByRole("button", { name: "Resize right edge" })[1].focus();
    await userEvent.keyboard("{ArrowLeft}");
    await waitFor(() => expect(args.onResize).toHaveBeenLastCalledWith({ start: 3, span: 6 }));
  },
};

// Criterion 2: the editor draws the page in an iframe of its own width. This stands in for it: a document of 375px inside the
// page, the page's stylesheets copied in, the frame portalled into it. The frame reads the canvas's width, not the host's.
function InCanvas({ width, children }: { width: number; children: ReactNode }) {
  const [body, setBody] = useState<HTMLElement | null>(null);
  return (
    <>
      <iframe
        title="Canvas"
        srcDoc="<!doctype html><html><head></head><body></body></html>"
        style={{ display: "block", width, maxWidth: "100%", height: 420, border: 0 }}
        onLoad={(event) => {
          const canvas = event.currentTarget.contentDocument!;
          for (const sheet of document.querySelectorAll("link[rel=stylesheet], style")) canvas.head.append(sheet.cloneNode(true));
          canvas.documentElement.className = document.documentElement.className;
          canvas.documentElement.setAttribute("data-theme", document.documentElement.getAttribute("data-theme") ?? "light");
          setBody(canvas.body);
        }}
      />
      {body && createPortal(<main className={`case-study ${archivoItalic.variable}`}><article>{children}</article></main>, body)}
    </>
  );
}

const canvasDocument = (root: HTMLElement) => root.querySelector("iframe")!.contentDocument!;

export const StackedInNarrowCanvas: Story = {
  args: { selected: true },
  render: (args) => (
    <>
      <InCanvas width={375}>
        <BlockFrame {...args} label="Image">
          <ImageBlock {...sampleImage} size="wide" />
        </BlockFrame>
      </InCanvas>
      <div style={{ height: 48 }} />
      <BlockFrame {...args} label="In the host">
        <ImageBlock {...sampleImage} size="wide" />
      </BlockFrame>
    </>
  ),
  play: async ({ canvasElement }) => {
    await waitFor(() => expect(canvasDocument(canvasElement).querySelector(".editor-frame")).not.toBeNull());
    const inside = canvasDocument(canvasElement);
    // The canvas is 375 wide (or the host, if that is narrower): stacked, with its outline and nothing else drawn on it.
    await expect(inside.documentElement.clientWidth).toBeLessThan(768);
    await expect(inside.querySelectorAll(".editor-handle, .editor-point")).toHaveLength(0);
    // The host of 768 or more draws its own frame in full: the narrow canvas did not borrow its width.
    if (WIDE()) await expect(canvasElement.querySelectorAll(".editor-handle")).toHaveLength(1);
  },
};

// Criterion 4: from the press on the handle until the release, the wrapper is carried: the ground fill, the one shadow and the
// grabbing cursor, at once. The pointer stays down at the end of the play, so the render shows it.
const resolved = (property: "background-color" | "box-shadow", token: string) => {
  const probe = document.body.appendChild(document.createElement("span"));
  probe.style.setProperty(property, `var(${token})`);
  const value = getComputedStyle(probe).getPropertyValue(property);
  probe.remove();
  return value;
};

// The wrapper carries the mark and spans the whole row; the fill and the shadow land on the block's own box inside it, the box
// the frame's outline is drawn around, which is narrower than the row here (a wide image is 10 columns, the line 8).
const carriedPlay: Story["play"] = async ({ canvasElement, canvas, userEvent, args }) => {
  await loadAllImages(canvasElement);
  if (!WIDE()) return;
  const wrapper = canvasElement.querySelector<HTMLElement>(".editor-block")!;
  const block = wrapper.children[1] as HTMLElement;
  await expect(wrapper).not.toHaveAttribute("data-carried");
  await userEvent.pointer({ keys: "[MouseLeft>]", target: canvas.getByRole("button", { name: "Move block" }) });
  await expect(args.onDragStart).toHaveBeenCalledTimes(1);
  await expect(wrapper).toHaveAttribute("data-carried");
  const style = getComputedStyle(block);
  await expect(style.backgroundColor).toBe(resolved("background-color", "--ground"));
  await expect(style.boxShadow).toBe(resolved("box-shadow", "--editor-shadow"));
  await expect(style.boxShadow).not.toBe("none");
  await expect(block.getBoundingClientRect().width).toBeLessThan(wrapper.getBoundingClientRect().width - 20);
  await expect(getComputedStyle(wrapper).boxShadow).toBe("none");
  await expect(getComputedStyle(wrapper).cursor).toBe("grabbing");
  // Instant: no transition on the block.
  await expect(style.transitionDuration).toBe("0s");
};

export const Carried: Story = {
  args: { selected: true },
  parameters: { harness: { hover: false } },
  play: carriedPlay,
};

// An inline text block, narrower than its row too.
export const CarriedText: Story = {
  args: { selected: true },
  parameters: { harness: { hover: false } },
  render: (args) => <FramedLine {...args} />,
  play: carriedPlay,
};

// Criterion 3, proven by a play and not a render (a cancelled drag looks like default). A pointercancel, or a lost capture while
// held, goes back to 0 and then ends, once each in that order, and nothing is carried. A release ends alone, and the lost
// capture that follows it (the browser fires one) does nothing, so the end never runs twice for one drag.
export const DragCancelled: Story = {
  args: { selected: true },
  play: async ({ canvasElement, canvas, userEvent, args }) => {
    await loadAllImages(canvasElement);
    if (!WIDE()) return;
    const wrapper = canvasElement.querySelector<HTMLElement>(".editor-block")!;
    const handle = canvas.getByRole("button", { name: "Move block" });
    const [drag, end] = [mocked(args.onDrag), mocked(args.onDragEnd)];
    const send = (type: string, clientY = 0, clientX = 0) => handle.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: 1, clientY, clientX, buttons: type === "pointermove" ? 1 : 0 }));
    const carry = () => {
      drag.mockClear();
      end.mockClear();
      send("pointerdown", 100, 40);
      send("pointermove", 180, 25);
    };
    for (const cancel of ["pointercancel", "lostpointercapture"]) {
      carry();
      // Both axes, in pixels from the press: down 80, left 15.
      await expect(drag).toHaveBeenLastCalledWith(80, -15);
      await expect(wrapper, `carried before ${cancel}`).toHaveAttribute("data-carried");
      drag.mockClear();
      send(cancel);
      await expect(drag).toHaveBeenCalledTimes(1);
      await expect(drag).toHaveBeenCalledWith(0, 0);
      await expect(end).toHaveBeenCalledTimes(1);
      await expect(drag.mock.invocationCallOrder[0]).toBeLessThan(end.mock.invocationCallOrder[0]);
      await waitFor(() => expect(wrapper, `gone after ${cancel}`).not.toHaveAttribute("data-carried"));
      // The capture the browser drops after the cancel does nothing.
      send("lostpointercapture");
      await expect(end).toHaveBeenCalledTimes(1);
    }
    // A release: one end, no drag back to 0, and the lost capture after it adds nothing.
    carry();
    drag.mockClear();
    send("pointerup", 180);
    send("lostpointercapture");
    await expect(end).toHaveBeenCalledTimes(1);
    await expect(drag).not.toHaveBeenCalled();
    await waitFor(() => expect(wrapper).not.toHaveAttribute("data-carried"));
    // Esc while held: the handle goes with the selection, and the drag the parent opened is cancelled, once.
    carry();
    drag.mockClear();
    handle.focus();
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(canvasElement.querySelector(".editor-handle")).toBeNull());
    await expect(drag).toHaveBeenCalledTimes(1);
    await expect(drag).toHaveBeenCalledWith(0, 0);
    await expect(end).toHaveBeenCalledTimes(1);
    await expect(wrapper).not.toHaveAttribute("data-carried");
  },
};

// Criterion 3: on the handle, Left and Right report a direction once each and Up and Down still ask to move. With no onShift, or a
// block that keeps no columns, the two keys do nothing.
export const HandleShiftKeys: Story = {
  args: { selected: true, onShift: fn() },
  play: async ({ canvas, userEvent, args }) => {
    if (!WIDE()) return;
    const handle = canvas.getByRole("button", { name: "Move block" });
    handle.focus();
    await userEvent.keyboard("{ArrowRight}");
    await expect(args.onShift).toHaveBeenCalledTimes(1);
    await expect(args.onShift).toHaveBeenLastCalledWith("right");
    await userEvent.keyboard("{ArrowLeft}");
    await expect(args.onShift).toHaveBeenCalledTimes(2);
    await expect(args.onShift).toHaveBeenLastCalledWith("left");
    await userEvent.keyboard("{ArrowUp}{ArrowDown}");
    await expect(args.onMove).toHaveBeenCalledTimes(2);
    await expect(args.onShift).toHaveBeenCalledTimes(2);
    await expect(handle).toHaveFocus();
  },
};

export const HandleShiftNeedsColumns: Story = {
  args: { selected: true, resizable: false, onShift: fn() },
  play: async ({ canvas, userEvent, args }) => {
    if (!WIDE()) return;
    canvas.getByRole("button", { name: "Move block" }).focus();
    await userEvent.keyboard("{ArrowRight}{ArrowLeft}");
    await expect(args.onShift).not.toHaveBeenCalled();
  },
};

export const HandleShiftNotPassed: Story = {
  args: { selected: true },
  play: async ({ canvas, userEvent, args }) => {
    if (!WIDE()) return;
    canvas.getByRole("button", { name: "Move block" }).focus();
    await userEvent.keyboard("{ArrowRight}{ArrowLeft}");
    await expect(args.onMove).not.toHaveBeenCalled();
    await expect(canvas.getByRole("button", { name: "Move block" })).toHaveFocus();
  },
};

// Criterion 7: the same one-line block, with its real neighbours (a block above and one below, each with its add line, so the
// block is off the page top and the points draw outside it). The tab's face between the block's top and bottom edges is the
// handle's, to its right edge. Every sample on it that a point takes stands above the top edge or below the bottom one.
export const OneLineTabFace: Story = {
  args: { selected: true, start: 2, span: 8 },
  render: (args) => (
    <>
      <BlockFrame {...idle} label="Image" after={<AddBlockLine onAdd={() => {}} />}>
        <ImageBlock {...sampleImage} size="inline" />
      </BlockFrame>
      <FramedLine {...args} />
      <BlockFrame {...idle} label="Image below" after={<AddBlockLine onAdd={() => {}} />}>
        <ImageBlock {...sampleImage} size="inline" />
      </BlockFrame>
    </>
  ),
  play: async ({ canvasElement, userEvent, args }) => {
    await loadAllImages(canvasElement);
    if (!WIDE()) return;
    const handle = canvasElement.querySelector<HTMLElement>(".editor-handle")!;
    handle.scrollIntoView({ block: "center" });
    const frame = canvasElement.querySelector(".editor-frame")!.getBoundingClientRect();
    const [top, bottom] = [frame.top + 2, frame.bottom - 2];
    // A press on the top left point's dot, 6px out from the block's edge and 6px above its top, resizes: the dot is 12px square.
    const [dotX, dotY] = [frame.left + 2 - 6, top - 6];
    const dot = document.elementFromPoint(dotX, dotY) as HTMLElement;
    await expect(dot?.closest(".editor-point")?.getAttribute("aria-label")).toBe("Resize left edge");
    await userEvent.pointer([
      { keys: "[MouseLeft>]", target: dot, coords: { clientX: dotX, clientY: dotY } },
      { target: dot, coords: { clientX: dotX + grid(canvasElement).column, clientY: dotY } },
      { keys: "[/MouseLeft]" },
    ]);
    await waitFor(() => expect(args.onResize).toHaveBeenCalledWith(expect.objectContaining({ start: 3 })));
    await expect(bottom - top).toBeLessThan(76);
    const box = handle.getBoundingClientRect();
    // The tab's face: 24 by 36px, 10px in from the hit area's left and 4px down.
    const [left, right, faceTop, faceBottom] = [box.left + 10, box.left + 34, box.top + 4, box.top + 40];
    const stolen: [number, number][] = [];
    for (let y = Math.ceil(faceTop); y < faceBottom; y++) {
      for (let x = Math.ceil(left); x < right; x++) {
        const hit = document.elementFromPoint(x + 0.5, y + 0.5);
        // A sample within a pixel of an edge is left out: the boxes are fractional and hit testing is not exact there.
        const inside = y + 0.5 > top + 1 && y + 0.5 < bottom - 1;
        if (inside) await expect(hit?.closest(".editor-handle"), `tab face at ${x},${y} between the edges`).toBe(handle);
        else if (hit?.closest(".editor-point") && (y + 0.5 <= top - 1 || y + 0.5 >= bottom + 1)) stolen.push([x, y]);
      }
    }
    // What the points keep is the two corner slivers of the face outside the block: 9px wide (from the dot's left edge to the
    // face's right edge), as tall as the face reaches above the top edge and below the bottom one.
    const size = (cells: [number, number][]) => [new Set(cells.map(([x]) => x)).size, new Set(cells.map(([, y]) => y)).size];
    const slivers = [stolen.filter(([, y]) => y + 0.5 <= top), stolen.filter(([, y]) => y + 0.5 >= bottom)].map(size);
    // Measured at 768 and 1280: 9px of patch plus the dot's 1px outline (two columns at the fractional edges), and a face reach
    // of (36 - the block's height) / 2, which is 4px only on a 28px line. The line is 26.8px at 768 and 30.6px at 1280.
    for (const [width, height] of slivers) {
      await expect(width, `sliver width, block ${bottom - top}px tall`).toBeLessThanOrEqual(11);
      await expect(height, `sliver height, block ${bottom - top}px tall`).toBeLessThanOrEqual(5);
    }
  },
};
