import { Fragment, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, waitFor } from "storybook/test";
import { Divider } from "@/components/blocks/Divider";
import { Image as ImageBlock } from "@/components/blocks/Image";
import { RichText } from "@/components/blocks/RichText";
import { AddBlockLine } from "@/components/editor/AddBlockLine";
import { BlockFrame, type Columns } from "@/components/editor/BlockFrame";
import { BlockPicker } from "@/components/editor/BlockPicker";
import { DropStrip } from "@/components/editor/DropStrip";
import { PointerMenu, type Box } from "@/components/editor/PointerMenu";
import { SettingsPopover } from "@/components/editor/SettingsPopover";
import type { RichTextDoc } from "@/lib/puck/rich-text";
import { archivoItalic } from "../app/fonts/italic";
import { Seams } from "../components/Seams";
import { sampleImage, stress, stripLabels } from "./fixtures";
import { loadAllImages } from "./measure";

// Editor canvas grid (docs/specs/editor-canvas-grid.md). The canvas below is the cms markup, as lib/puck/frames.tsx draws it:
// article > [data-puck-dropzone] > div[data-start][data-span] > .editor-block > the block, with the block's own root carrying
// the same two attributes. It holds local state: what is selected, the columns each block was set to, the picker.
type Item = { id: string; name: string; render: (columns?: Columns) => ReactNode; columns?: Columns; resizable?: boolean };

const doc = (text: string): RichTextDoc => ({ type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text }] }] });
const SHORT = "The scheduler replaced three calendars and a paper list.";
const LONG = "Staff juggled three calendars and a paper list, so double bookings were part of every week. ".repeat(4);

const picture = (id: string, columns?: Columns): Item => ({
  id,
  name: id,
  columns,
  resizable: true,
  render: (placement) => <ImageBlock {...sampleImage} size="inline" placement={placement} />,
});
const text = (id: string, words: string, columns?: Columns): Item => ({
  id,
  name: id,
  columns,
  resizable: true,
  render: (placement) => <RichText doc={doc(words)} placement={placement} />,
});
const rule = (id: string, space: number): Item => ({ id, name: id, render: (placement) => <Divider space={space} placement={placement} /> });

const pair = (): Item[] => [picture("Picture", { start: 1, span: 6 }), text("Words", LONG, { start: 7, span: 6 })];

// The page as a visitor sees it: each block's root is the article's child.
function PublicPage({ items }: { items: Item[] }) {
  return (
    <main className={`case-study ${archivoItalic.variable}`}>
      <article>
        {items.map((item) => (
          <Fragment key={item.id}>{item.render(item.columns)}</Fragment>
        ))}
      </article>
    </main>
  );
}

const TYPES = ["Text", "Image"];
const boxOf = (element: Element): Box => {
  const { top, left, width, height } = element.getBoundingClientRect();
  return { top, left, width, height };
};

// Drag beside, the kit half (docs/specs/drag-beside-kit.md). The strip is shown at a fixed box, never from the drop rules: its
// columns, the block it sits beside (same top and height) or under (one gap below it, `height` tall), and its label.
type StripAt = { start: number; span: number; label: string; beside?: string; below?: string; height?: number };

type CanvasProps = { first: Item[]; selected?: string; menu?: string; compare?: boolean; strip?: StripAt; hover?: string };

function Canvas({ first, selected: firstSelected, menu, compare = false, strip, hover }: CanvasProps) {
  const [items, setItems] = useState(first);
  const [selected, setSelected] = useState<string | null>(firstSelected ?? null);
  const [picking, setPicking] = useState<string | null>(null);
  const [anchor, setAnchor] = useState<Box | null>(null);
  const [settings, setSettings] = useState(Boolean(menu));
  const added = useRef(1);
  const stage = useRef<HTMLDivElement>(null);

  // The pointer menu's stand-in, as in the PointerMenu stories: it measures the selected block's root in this window.
  useLayoutEffect(() => {
    const part = menu && stage.current?.querySelector<HTMLElement>(`[data-id="${menu}"] .editor-block > :nth-child(2)`);
    if (!part) return;
    const read = () => setAnchor(boxOf(part));
    read();
    window.addEventListener("scroll", read, true);
    window.addEventListener("resize", read);
    return () => {
      window.removeEventListener("scroll", read, true);
      window.removeEventListener("resize", read);
    };
  }, [menu]);

  // The edit chrome's mark on the block under the pointer, set by hand: no pointer is needed to show the outline.
  useLayoutEffect(() => {
    const block = hover ? stage.current?.querySelector(`[data-id="${hover}"] .editor-block`) : null;
    block?.setAttribute("data-edit-hover", "");
    return () => block?.removeAttribute("data-edit-hover");
  }, [hover]);

  const [box, setBox] = useState<Box | null>(null);
  useLayoutEffect(() => {
    if (!strip) return;
    const zone = stage.current!.querySelector<HTMLElement>("[data-puck-dropzone]")!;
    const read = () => {
      const [at, own] = [zone.getBoundingClientRect(), stage.current!.querySelector(`[data-id="${strip.beside ?? strip.below}"]`)!.getBoundingClientRect()];
      const column = at.width / 12;
      const top = strip.beside ? own.top - at.top : own.bottom - at.top + parseFloat(getComputedStyle(zone.firstElementChild!).marginTop);
      setBox({ top, left: (strip.start - 1) * column, width: strip.span * column, height: strip.beside ? own.height : (strip.height ?? 120) });
    };
    read();
    const watch = new ResizeObserver(read);
    watch.observe(zone);
    for (const child of zone.children) watch.observe(child);
    return () => watch.disconnect();
  }, [strip]);

  // The stand-in for the cms: one press moves the start by 1 column, keeps the span, and does nothing at the grid's edge.
  const shift = (id: string, direction: "left" | "right") =>
    setItems((now) =>
      now.map((item) => {
        const at = item.columns && item.columns.start + (direction === "left" ? -1 : 1);
        return item.id === id && item.columns && at! >= 1 && at! + item.columns.span <= 13 ? { ...item, columns: { ...item.columns, start: at! } } : item;
      }),
    );
  const setColumns = (id: string, columns: Columns) => setItems((now) => now.map((item) => (item.id === id ? { ...item, columns } : item)));
  const insertAfter = (index: number) => {
    const id = `Added ${added.current++}`;
    setItems((now) => now.toSpliced(index + 1, 0, text(id, "A block added from the plus.")));
    setSelected(id);
    setPicking(null);
  };
  const idle = () => {};

  return (
    <div ref={stage} data-edit-canvas={hover ? "" : undefined}>
      <Seams />
      {compare && <PublicPage items={items} />}
      <main className={`case-study ${archivoItalic.variable}`}>
        <article>
          <div data-puck-dropzone="root:default-zone">
            {items.map((item, index) => {
              const columns = item.columns;
              return (
                <div key={item.id} data-id={item.id} data-start={columns?.start} data-span={columns?.span}>
                  <BlockFrame
                    selected={selected === item.id}
                    label={item.name}
                    start={columns?.start}
                    span={columns?.span}
                    resizable={item.resizable}
                    onSelect={() => setSelected(item.id)}
                    onDeselect={() => setSelected(null)}
                    onResize={(next) => setColumns(item.id, next)}
                    onShift={(direction) => shift(item.id, direction)}
                    onMove={idle}
                    onDragStart={idle}
                    onDrag={idle}
                    onDragEnd={idle}
                    after={
                      <AddBlockLine onAdd={() => setPicking(picking === item.id ? null : item.id)} open={picking === item.id}>
                        {picking === item.id && <BlockPicker types={TYPES} onPick={() => insertAfter(index)} onClose={() => setPicking(null)} />}
                      </AddBlockLine>
                    }
                  >
                    {item.render(columns)}
                  </BlockFrame>
                </div>
              );
            })}
            {strip && box && <DropStrip box={box} label={strip.label} />}
          </div>
        </article>
      </main>
      {menu && (
        <PointerMenu mode="text" anchor={anchor} onOutside={idle} onAction={() => setSettings((on) => !on)} marks={["bold", "italic", "link"]} activeMarks={[]} canMoveUp settingsOpen={settings}>
          {settings && (
            <SettingsPopover title="Text block · Settings" onClose={() => setSettings(false)}>
              <label>
                Link
                <input defaultValue="https://example.com/" />
              </label>
            </SettingsPopover>
          )}
        </PointerMenu>
      )}
    </div>
  );
}

const meta = {
  title: "Editor/Canvas grid",
  component: Canvas,
  parameters: { layout: "fullscreen" },
} satisfies Meta<typeof Canvas>;

export default meta;
type Story = StoryObj<typeof meta>;

const WIDE = () => window.innerWidth >= 768;
const articleOf = (root: Element, index = 0) => root.querySelectorAll("article")[index];
const zoneOf = (root: Element) => root.querySelector("[data-puck-dropzone]")!;
const cell = (root: Element, id: string) => root.querySelector<HTMLElement>(`[data-id="${id}"]`)!;
// The block's own root, the second child of the frame's wrapper (the first is its Tab stop).
const rootIn = (item: Element) => item.querySelector(":scope > .editor-block")!.children[1];
const placeIn = (el: Element, article: Element) => {
  const [a, r] = [article.getBoundingClientRect(), el.getBoundingClientRect()];
  return { left: r.left - a.left, width: r.width, top: r.top - a.top, bottom: r.bottom - a.top };
};
const columnOf = (root: Element) => articleOf(root, root.querySelectorAll("article").length - 1).getBoundingClientRect().width / 12;
const announced = (root: Element) => root.querySelectorAll(".editor-block > [role=status]")[1]?.textContent;
const point = (root: HTMLElement, corner: string) => root.querySelector<HTMLElement>(`.editor-point[data-corner="${corner}"]`)!;

// Criterion 3: the same blocks in the public markup and in the cms markup sit at the same left, width and top, to the pixel.
async function expectSamePlaces(root: HTMLElement) {
  await loadAllImages(root);
  await waitFor(() => {
    const pub = [...articleOf(root, 0).children];
    const cms = [...zoneOf(root).children].map(rootIn);
    expect(cms.length).toBe(pub.length);
    pub.forEach((block, index) => {
      const [a, b] = [placeIn(block, articleOf(root, 0)), placeIn(cms[index], articleOf(root, 1))];
      for (const key of ["left", "width", "top", "bottom"] as const) expect(Math.abs(a[key] - b[key]), `block ${index} ${key}: ${a[key]} against ${b[key]}`).toBeLessThanOrEqual(1);
    });
  });
}

// A block with no placement takes its own row, full width, as the public page draws it.
export const Default: Story = {
  args: { first: [picture("Picture"), text("Words", SHORT)] },
  play: async ({ canvasElement }) => {
    await loadAllImages(canvasElement);
    const [one, two] = [placeIn(rootIn(cell(canvasElement, "Picture")), articleOf(canvasElement)), placeIn(rootIn(cell(canvasElement, "Words")), articleOf(canvasElement))];
    await expect(two.top).toBeGreaterThanOrEqual(one.bottom);
  },
};

// The walk starts here: the picture and the text both full width, nothing selected. Pulling the picture's right point in and moving the
// text's left point over puts them in one row.
export const WholePage: Story = {
  args: { first: [picture("Picture"), text("Words", LONG)] },
  play: async ({ canvasElement }) => {
    await loadAllImages(canvasElement);
    const article = articleOf(canvasElement).getBoundingClientRect();
    for (const id of ["Picture", "Words"]) await expect(Math.abs(cell(canvasElement, id).getBoundingClientRect().width - article.width)).toBeLessThanOrEqual(1);
    await expect(canvasElement.querySelector(".editor-frame")).toBeNull();
  },
};

export const Focus: Story = {
  args: { first: pair(), selected: "Words" },
  parameters: { harness: { hover: false } },
  play: async ({ canvas }) => {
    const stop = canvas.getByRole("button", { name: "Words" });
    stop.focus();
    // It is selected, and its frame says so: no second line.
    await expect(stop).toHaveFocus();
    await expect(getComputedStyle(stop).outlineStyle).toBe("none");
  },
};

export const TwoBlocksPaired: Story = {
  args: { first: pair(), compare: true },
  play: async ({ canvasElement }) => {
    await expectSamePlaces(canvasElement);
    if (!WIDE()) return;
    const [one, two] = [cell(canvasElement, "Picture").getBoundingClientRect(), cell(canvasElement, "Words").getBoundingClientRect()];
    await expect(Math.abs(one.top - two.top)).toBeLessThanOrEqual(1);
    await expect(two.left).toBeGreaterThanOrEqual(one.right - 1);
  },
};

// Criterion 7: on the text block the points read 7 to 12. An arrow key on its left point writes start 6, span 7 and the text drops
// to its own row; pressing back puts it beside the picture again. Focus stays on the point.
export const PairWithOneSelected: Story = {
  args: { first: pair(), selected: "Words" },
  play: async ({ canvasElement, userEvent }) => {
    await loadAllImages(canvasElement);
    if (!WIDE()) return;
    const article = articleOf(canvasElement);
    const [column, left] = [columnOf(canvasElement), article.getBoundingClientRect().left];
    const frame = canvasElement.querySelector(".editor-frame")!.getBoundingClientRect();
    await expect(Math.round((frame.left + 2 - left) / column)).toBe(6);
    await expect(Math.round((frame.right - 2 - left) / column)).toBe(12);
    const handle = point(canvasElement, "tl");
    handle.focus();
    await userEvent.keyboard("{ArrowLeft}");
    await waitFor(() => expect(zoneOf(canvasElement).children[1].getAttribute("data-start")).toBe("6"));
    await expect(zoneOf(canvasElement).children[1].getAttribute("data-span")).toBe("7");
    await waitFor(() => expect(cell(canvasElement, "Words").getBoundingClientRect().top).toBeGreaterThanOrEqual(cell(canvasElement, "Picture").getBoundingClientRect().bottom));
    await waitFor(() => expect(announced(canvasElement)).toBe("Columns 6 to 12 of 12"));
    await expect(handle).toHaveFocus();
    await userEvent.keyboard("{ArrowRight}");
    await waitFor(() => expect(Math.abs(cell(canvasElement, "Words").getBoundingClientRect().top - cell(canvasElement, "Picture").getBoundingClientRect().top)).toBeLessThanOrEqual(1));
    await waitFor(() => expect(announced(canvasElement)).toBe("Columns 7 to 12 of 12"));
    await expect(handle).toHaveFocus();
  },
};

// Under 768 every block is full width, in page order, with no handle and no points. From 768 the pair sits beside.
export const PairStacked: Story = {
  args: { first: pair(), selected: "Picture" },
  play: async ({ canvasElement }) => {
    await loadAllImages(canvasElement);
    const article = articleOf(canvasElement).getBoundingClientRect();
    const [one, two] = [cell(canvasElement, "Picture").getBoundingClientRect(), cell(canvasElement, "Words").getBoundingClientRect()];
    if (WIDE()) return expect(Math.abs(one.top - two.top)).toBeLessThanOrEqual(1);
    for (const box of [one, two]) await expect(Math.abs(box.width - article.width)).toBeLessThanOrEqual(1);
    await expect(two.top).toBeGreaterThanOrEqual(one.bottom);
    await expect(canvasElement.querySelectorAll(".editor-handle, .editor-point")).toHaveLength(0);
  },
};

// Criterion 6: the picture's right edge goes to seam 8. The text, later in page order, drops to its own row and stays on 7 to 12.
export const ResizedPastNeighbour: Story = {
  args: { first: pair(), selected: "Picture" },
  play: async ({ canvasElement, userEvent }) => {
    await loadAllImages(canvasElement);
    if (!WIDE()) return;
    const right = canvasElement.querySelector<HTMLElement>('.editor-point[data-corner="tr"]')!;
    right.focus();
    await userEvent.keyboard("{ArrowRight}{ArrowRight}");
    await waitFor(() => expect(announced(canvasElement)).toBe("Columns 1 to 8 of 12"));
    const [one, two] = [cell(canvasElement, "Picture").getBoundingClientRect(), cell(canvasElement, "Words").getBoundingClientRect()];
    await expect(two.top).toBeGreaterThanOrEqual(one.bottom);
    await expect(Math.round((two.left - articleOf(canvasElement).getBoundingClientRect().left) / columnOf(canvasElement))).toBe(6);
    await expect(Math.round(two.width / columnOf(canvasElement))).toBe(6);
    await expect(right).toHaveFocus();
  },
};

// Criterion 10: the room above and below each divider is the public page's, for the small, medium and large rule.
export const DividerInTheGrid: Story = {
  args: {
    first: [picture("Picture"), rule("Small", 32), text("Words", SHORT), rule("Medium", 48), picture("Second"), rule("Large", 96), text("Last", SHORT)],
    compare: true,
  },
  play: async ({ canvasElement }) => {
    await expectSamePlaces(canvasElement);
    const [pub, cms] = [[...articleOf(canvasElement, 0).children], [...zoneOf(canvasElement).children].map(rootIn)];
    const [a, b] = [pub, cms].map((blocks, which) => blocks.map((el) => placeIn(el, articleOf(canvasElement, which))));
    // The box meets the block above and the block below, so the room is the same on both sides of the rule (a 32px one is 2px
    // short of a wide page's gap).
    for (const at of [1, 3, 5]) {
      await expect(Math.abs(a[at].top - a[at - 1].bottom)).toBeLessThanOrEqual(1);
      await expect(Math.abs(a[at + 1].top - a[at].bottom)).toBeLessThanOrEqual(2.5);
    }
    for (const at of [1, 3, 5]) {
      await expect(Math.abs(a[at].top - a[at - 1].bottom - (b[at].top - b[at - 1].bottom))).toBeLessThanOrEqual(1);
      await expect(Math.abs(a[at + 1].top - a[at].bottom - (b[at + 1].top - b[at].bottom))).toBeLessThanOrEqual(1);
    }
  },
};

// Criterion 11: beside a taller neighbour, the short block's add line sits under it at its own width and takes a press. A block added
// there goes next in page order and, with no placement, takes its own row.
export const AddLineUnderShortBlock: Story = {
  args: { first: [picture("Picture", { start: 1, span: 6 }), text("Words", SHORT, { start: 7, span: 6 }), text("Last", SHORT)] },
  play: async ({ canvasElement, canvas, userEvent }) => {
    await loadAllImages(canvasElement);
    const short = rootIn(cell(canvasElement, "Words")).getBoundingClientRect();
    const line = cell(canvasElement, "Words").querySelector(".editor-add")!.getBoundingClientRect();
    if (WIDE()) {
      await expect(Math.abs(line.left - short.left)).toBeLessThanOrEqual(1);
      await expect(Math.abs(line.width - short.width)).toBeLessThanOrEqual(1);
      await expect(line.top).toBeGreaterThanOrEqual(short.bottom - 1);
    }
    const plus = cell(canvasElement, "Words").querySelector<HTMLElement>(".editor-add-btn")!;
    plus.scrollIntoView({ block: "center" });
    const at = plus.getBoundingClientRect();
    await expect(document.elementFromPoint(at.left + at.width / 2, at.top + at.height / 2)?.closest(".editor-add-btn")).toBe(plus);
    await userEvent.click(plus);
    await userEvent.type(canvas.getByRole("combobox"), "text");
    await userEvent.keyboard("{Enter}");
    const added = zoneOf(canvasElement).children[2] as HTMLElement;
    await expect(added.dataset.id).toBe("Added 1");
    await expect(added.hasAttribute("data-start")).toBe(false);
    await expect(zoneOf(canvasElement).children[1]).toBe(cell(canvasElement, "Words"));
    await waitFor(() => expect(Math.abs(added.getBoundingClientRect().width - articleOf(canvasElement).getBoundingClientRect().width)).toBeLessThanOrEqual(1));
  },
};

// Criterion 12: the least room a menu ever has. A 2-column block on columns 11 to 12, last on the page, the page scrolled to its
// floor, its menu and its settings open: both lie wholly inside the viewport.
export const LeastRoom: Story = {
  args: {
    first: [...Array.from({ length: 5 }, (_, n) => text(`Filler ${n + 1}`, LONG)), text("Narrow", SHORT, { start: 11, span: 2 })],
    selected: "Narrow",
    menu: "Narrow",
  },
  play: async ({ canvasElement }) => {
    await loadAllImages(canvasElement);
    window.scrollTo(0, document.documentElement.scrollHeight);
    await waitFor(() => expect(window.scrollY).toBeGreaterThan(0));
    await waitFor(() => expect(canvasElement.querySelector(".editor-popover")).not.toBeNull());
    const inside = (el: Element) => {
      const box = el.getBoundingClientRect();
      return box.top >= -0.5 && box.left >= -0.5 && box.bottom <= window.innerHeight + 0.5 && box.right <= window.innerWidth + 0.5;
    };
    await waitFor(() => {
      expect(inside(canvasElement.querySelector(".editor-pointer")!), "menu").toBe(true);
      expect(inside(canvasElement.querySelector(".editor-popover")!), "settings").toBe(true);
    });
  },
};

// A block with no columns (resizable off): selected, it draws its outline and its handle and no points, and says no columns line.
// Tab goes from the handle to the add line.
export const NotResizableSelected: Story = {
  args: { first: [{ ...picture("Picture"), resizable: false }, text("Words", SHORT)], selected: "Picture" },
  play: async ({ canvasElement, userEvent }) => {
    await loadAllImages(canvasElement);
    await expect(canvasElement.querySelector(".editor-frame")).not.toBeNull();
    await expect(canvasElement.querySelectorAll(".editor-point")).toHaveLength(0);
    await expect(canvasElement.querySelectorAll(".editor-block > [role=status]")).toHaveLength(1);
    if (!WIDE()) return;
    const handle = canvasElement.querySelector<HTMLElement>(".editor-handle")!;
    handle.focus();
    await userEvent.tab();
    await expect(document.activeElement).toBe(cell(canvasElement, "Picture").querySelector(".editor-add-btn"));
  },
};

// The longest realistic prose (the stress quote, 282 characters) in the half of a pair.
export const LongestString: Story = {
  args: { first: [picture("Picture", { start: 1, span: 6 }), text("Words", stress.quote.replaceAll("\n", " "), { start: 7, span: 6 })], selected: "Words", compare: true },
  play: async ({ canvasElement }) => {
    await expectSamePlaces(canvasElement);
    const [pub, cms] = [articleOf(canvasElement, 0).getBoundingClientRect(), articleOf(canvasElement, 1).getBoundingClientRect()];
    await expect(Math.abs(pub.width - cms.width)).toBeLessThanOrEqual(1);
  },
};

// ---- Drag beside, the kit half (docs/specs/drag-beside-kit.md) ----

// A token as the browser resolves it, for a colour property.
const resolved = (property: "color" | "background-color" | "font-family", token: string) => {
  const probe = document.body.appendChild(document.createElement("span"));
  probe.style.setProperty(property, `var(${token})`);
  const value = getComputedStyle(probe).getPropertyValue(property);
  probe.remove();
  return value;
};
const stripIn = (root: Element) => root.querySelector<HTMLElement>(".editor-strip")!;
const frameWait = () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => done(null))));

// Criteria 4 to 6, and under 768 (the play-only case) no strip is drawn. The strip sits where it was asked to, in its own look, and
// no block's box touches it: its dashed edge is inside its own box, so a strip on columns 7 to 12 puts no pixel on column 6.
async function expectStrip(root: HTMLElement, label: string, at: { start: number; span: number }) {
  await loadAllImages(root);
  await waitFor(() => expect(stripIn(root)).toBeTruthy());
  const strip = stripIn(root);
  if (!WIDE()) return expect(getComputedStyle(strip).display).toBe("none");
  const style = getComputedStyle(strip);
  await expect([style.borderTopStyle, style.borderTopWidth, style.borderTopColor]).toEqual(["dashed", "1px", resolved("color", "--fg")]);
  await expect(style.backgroundColor).toBe(resolved("background-color", "--color-seam"));
  await expect([style.pointerEvents, style.boxSizing, style.transitionDuration, style.animationName]).toEqual(["none", "border-box", "0s", "none"]);
  await expect(style.fontFamily).toBe(resolved("font-family", "--font-mono"));
  const [box, zone] = [strip.getBoundingClientRect(), zoneOf(root).getBoundingClientRect()];
  const column = zone.width / 12;
  await expect(Math.abs(box.left - zone.left - (at.start - 1) * column)).toBeLessThanOrEqual(1);
  await expect(Math.abs(box.width - at.span * column)).toBeLessThanOrEqual(1);
  // The label is inside the strip, in the strip's own type, and said once through the status line, which fills a frame later.
  await expect(strip.querySelector("span")!.textContent).toBe(label);
  await expect(strip.scrollWidth).toBeLessThanOrEqual(strip.clientWidth);
  await expect(strip.scrollHeight).toBeLessThanOrEqual(strip.clientHeight);
  await waitFor(() => expect(strip.querySelector("[role=status]")!.textContent).toBe(label));
  // No block lies under the strip, and the strip is no one's focus stop.
  for (const block of zoneOf(root).querySelectorAll("[data-id]")) {
    const other = block.getBoundingClientRect();
    const apart = other.right <= box.left + 0.5 || other.left >= box.right - 0.5 || other.bottom <= box.top + 0.5 || other.top >= box.bottom - 0.5;
    await expect(apart, `${(block as HTMLElement).dataset.id} clear of the strip`).toBe(true);
  }
  await expect(strip.querySelectorAll("button, a, [tabindex]")).toHaveLength(0);
}

// The strip beside a block: the picture on columns 1 to 6, the strip on 7 to 12 at the picture's top and height.
export const StripBesideBlock: Story = {
  args: { first: [picture("Picture", { start: 1, span: 6 }), text("Words", SHORT)], strip: { start: 7, span: 6, label: stripLabels.beside, beside: "Picture" } },
  play: async ({ canvasElement }) => {
    await expectStrip(canvasElement, stripLabels.beside, { start: 7, span: 6 });
    if (!WIDE()) return;
    await expect(stripIn(canvasElement).getBoundingClientRect().left).toBeGreaterThanOrEqual(cell(canvasElement, "Picture").getBoundingClientRect().right - 0.5);
  },
};

// The strip in a row of its own, under the last block.
export const StripInItsOwnRow: Story = {
  args: { first: [picture("Picture"), text("Words", SHORT)], strip: { start: 4, span: 6, label: stripLabels.ownRow, below: "Words" } },
  play: async ({ canvasElement }) => {
    await expectStrip(canvasElement, stripLabels.ownRow, { start: 4, span: 6 });
    if (WIDE()) await expect(stripIn(canvasElement).getBoundingClientRect().top).toBeGreaterThanOrEqual(cell(canvasElement, "Words").getBoundingClientRect().bottom);
  },
};

// The least room the strip has: under the last block, with the page scrolled to its floor, it lies wholly in the window.
export const DragAtThePageFloor: Story = {
  args: {
    first: [...Array.from({ length: 5 }, (_, n) => text(`Filler ${n + 1}`, LONG)), text("Last", SHORT)],
    strip: { start: 7, span: 6, label: stripLabels.beside, below: "Last", height: 160 },
  },
  play: async ({ canvasElement }) => {
    await expectStrip(canvasElement, stripLabels.beside, { start: 7, span: 6 });
    if (!WIDE()) return;
    window.scrollTo(0, document.documentElement.scrollHeight);
    await waitFor(() => expect(window.scrollY).toBeGreaterThan(0));
    const box = stripIn(canvasElement).getBoundingClientRect();
    await expect(box.top).toBeGreaterThanOrEqual(-0.5);
    await expect(box.bottom).toBeLessThanOrEqual(window.innerHeight + 0.5);
  },
};

// The longest label, "Columns 11 to 12", in a 2-column strip: it wraps inside the strip and is never cut.
export const LongestStripLabel: Story = {
  args: { first: [picture("Picture", { start: 1, span: 10 }), text("Words", SHORT)], strip: { start: 11, span: 2, label: stripLabels.longest, beside: "Picture" } },
  play: async ({ canvasElement }) => expectStrip(canvasElement, stripLabels.longest, { start: 11, span: 2 }),
};

// The dashed outline is drawn on the block's own box, the one the selected frame draws around, not on the wrapper around it.
const drawn = (canvasElement: HTMLElement, name: string) => cell(canvasElement, name).querySelector(".editor-block > .editor-pick + *")!;

// Criterion 7: in a pair, the hovered block draws its dashed outline 1px inside its own edge, so no pixel of it lies on the block beside.
export const HoverInAPair: Story = {
  args: { first: pair(), hover: "Words" },
  parameters: { harness: { hover: false } },
  play: async ({ canvasElement }) => {
    await loadAllImages(canvasElement);
    const hovered = drawn(canvasElement, "Words");
    const style = getComputedStyle(hovered);
    await expect([style.outlineStyle, style.outlineWidth, style.outlineOffset, style.outlineColor]).toEqual(["dashed", "1px", "-1px", resolved("color", "--fg")]);
    if (WIDE()) await expect(cell(canvasElement, "Picture").getBoundingClientRect().right).toBeLessThanOrEqual(hovered.getBoundingClientRect().left + 0.5);
  },
};

// A block with no placement keeps its outline 4px outside.
export const HoverWithNoPlacement: Story = {
  args: { first: [picture("Picture"), text("Words", SHORT)], hover: "Words" },
  parameters: { harness: { hover: false } },
  play: async ({ canvasElement }) => {
    await expect(getComputedStyle(drawn(canvasElement, "Words")).outlineOffset).toBe("4px");
  },
};

// Criterion 8: while the handle holds a block, the block beside wears no hover outline. Let go, and it wears it again.
export const HoverWhileCarried: Story = {
  args: { first: pair(), selected: "Words", hover: "Picture" },
  parameters: { harness: { hover: false } },
  play: async ({ canvasElement, canvas, userEvent }) => {
    await loadAllImages(canvasElement);
    if (!WIDE()) return;
    const outlined = getComputedStyle(drawn(canvasElement, "Picture"));
    await expect(outlined.outlineColor).toBe(resolved("color", "--fg"));
    const handle = canvas.getByRole("button", { name: "Move block" });
    await userEvent.pointer({ keys: "[MouseLeft>]", target: handle });
    await waitFor(() => expect(canvasElement.querySelector("[data-carried]")).not.toBeNull());
    await waitFor(() => expect(getComputedStyle(drawn(canvasElement, "Picture")).outlineColor).not.toBe(resolved("color", "--fg")));
    await userEvent.pointer({ keys: "[/MouseLeft]" });
    await waitFor(() => expect(getComputedStyle(drawn(canvasElement, "Picture")).outlineColor).toBe(resolved("color", "--fg")));
  },
};

// Criterion 3: Right on the handle steps the block one column, keeps its span, and says the columns once the parent has written
// the step. At the grid's edge the parent writes nothing and nothing is said. Focus stays on the handle.
export const ShiftedByKey: Story = {
  args: { first: [picture("Picture", { start: 1, span: 6 }), text("Words", SHORT, { start: 7, span: 5 })], selected: "Words" },
  play: async ({ canvasElement, userEvent }) => {
    await loadAllImages(canvasElement);
    if (!WIDE()) return;
    const handle = canvasElement.querySelector<HTMLElement>(".editor-handle")!;
    handle.focus();
    await expect(announced(canvasElement)).toBe("");
    await userEvent.keyboard("{ArrowRight}");
    await waitFor(() => expect(zoneOf(canvasElement).children[1].getAttribute("data-start")).toBe("8"));
    await expect(zoneOf(canvasElement).children[1].getAttribute("data-span")).toBe("5");
    await waitFor(() => expect(announced(canvasElement)).toBe("Columns 8 to 12 of 12"));
    await expect(handle).toHaveFocus();
    // At the edge: no change to the columns, and the line is not touched.
    const line = canvasElement.querySelectorAll(".editor-block > [role=status]")[1];
    let touched = 0;
    const watch = new MutationObserver((records) => (touched += records.length));
    watch.observe(line, { childList: true, characterData: true, subtree: true });
    await userEvent.keyboard("{ArrowRight}");
    await frameWait();
    watch.disconnect();
    await expect(touched).toBe(0);
    await expect(zoneOf(canvasElement).children[1].getAttribute("data-start")).toBe("8");
    await userEvent.keyboard("{ArrowLeft}");
    await waitFor(() => expect(announced(canvasElement)).toBe("Columns 7 to 11 of 12"));
    await expect(handle).toHaveFocus();
  },
};

// A block that starts at the edge and is pressed toward it: nothing is written and nothing is said.
export const ShiftAtTheEdge: Story = {
  args: { first: [picture("Picture", { start: 1, span: 6 }), text("Words", SHORT, { start: 8, span: 5 })], selected: "Words" },
  play: async ({ canvasElement, userEvent }) => {
    await loadAllImages(canvasElement);
    if (!WIDE()) return;
    canvasElement.querySelector<HTMLElement>(".editor-handle")!.focus();
    await userEvent.keyboard("{ArrowRight}");
    await frameWait();
    await expect(zoneOf(canvasElement).children[1].getAttribute("data-start")).toBe("8");
    await expect(announced(canvasElement)).toBe("");
  },
};

// The walk starts here: a text block on columns 4 to 9 near the top, a picture under it, nothing selected. A press on the text
// selects it; its handle's Right key steps it one column (the stand-in above does what the cms does).
export const TextToMove: Story = {
  args: { first: [text("Text", LONG, { start: 4, span: 6 }), picture("Picture")] },
  play: async ({ canvasElement }) => {
    await loadAllImages(canvasElement);
    await expect(canvasElement.querySelector(".editor-frame")).toBeNull();
    if (WIDE()) await expect(cell(canvasElement, "Text").getBoundingClientRect().top).toBeLessThan(window.innerHeight / 2);
  },
};
