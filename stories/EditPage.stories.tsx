import { Fragment, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, waitFor } from "storybook/test";
import { BeforeAfter } from "@/components/blocks/BeforeAfter";
import { CaseStudyHeader } from "@/components/blocks/CaseStudyHeader";
import { Divider } from "@/components/blocks/Divider";
import { Gallery } from "@/components/blocks/Gallery";
import { Image as ImageBlock } from "@/components/blocks/Image";
import { Metrics } from "@/components/blocks/Metrics";
import { Quote } from "@/components/blocks/Quote";
import { RichText } from "@/components/blocks/RichText";
import { SectionHeading } from "@/components/blocks/SectionHeading";
import { Spacer } from "@/components/blocks/Spacer";
import { Video } from "@/components/blocks/Video";
import { AddBlockLine } from "@/components/editor/AddBlockLine";
import { BlockFrame, blockLabel, type Columns } from "@/components/editor/BlockFrame";
import { BlockPicker } from "@/components/editor/BlockPicker";
import type { ImageSize } from "@/lib/content/layout";
import { PageMenu } from "@/components/editor/PageMenu";
import { PointerMenu, StatusChip, type Box } from "@/components/editor/PointerMenu";
import { SettingsPopover } from "@/components/editor/SettingsPopover";
import { onEscape } from "@/components/editor/keys";
import type { BarAction, SaveStatus } from "@/components/editor/types";
import { renderRichText } from "@/lib/puck/rich-text";
import {
  blockTypes,
  fullDoc,
  manyImages,
  sampleBeforeAfter,
  sampleDivider,
  sampleGallery,
  sampleHeader,
  sampleImage,
  sampleMetrics,
  sampleQuote,
  sampleSectionHeading,
  sampleSpacer,
  sampleVideo,
  stress,
} from "./fixtures";
import { loadAllImages } from "./measure";

// A block on the page: what it is called in the picker, what it draws, the alt text it was given (an image's) and the columns it
// was set to (none: the public layout).
type Item = { id: number; type: string; node: ReactNode; alt?: string; size?: ImageSize; columns?: Columns };
type Layer = "page" | "settings" | { picker: number | "header" } | null;
type Start = "header" | "first" | "image" | null;

const make = (type: string): ReactNode =>
  ({
    "Section heading": <SectionHeading {...sampleSectionHeading} />,
    Text: <RichText doc={fullDoc} />,
    // A block the picker adds has no alt yet.
    Image: <ImageBlock {...sampleImage} image={{ ...sampleImage.image, alt: "" }} size="inline" />,
    Gallery: <Gallery {...sampleGallery} columns={3} />,
    Video: <Video {...sampleVideo} />,
    "Before / after": <BeforeAfter {...sampleBeforeAfter} />,
    Divider: <Divider {...sampleDivider} />,
    Quote: <Quote {...sampleQuote} />,
    Metrics: <Metrics {...sampleMetrics} />,
    Spacer: <Spacer {...sampleSpacer} />,
  })[type];

// The same blocks, in the same order, as the CaseStudy story.
const firstItems = (): Item[] => [
  { id: 1, type: "Section heading", node: make("Section heading") },
  { id: 2, type: "Text", node: make("Text") },
  // Three images that tell the frames' names apart: the sample's alt, no alt, and the longest alt in the repo (cut to 60).
  ...(["inline", "wide", "full"] as const).map((size, index) => {
    const alt = [sampleImage.image.alt, "", stress.alt][index];
    return { id: 3 + index, type: "Image", size, alt, node: <ImageBlock {...sampleImage} image={{ ...sampleImage.image, alt }} size={size} /> };
  }),
  { id: 6, type: "Gallery", node: <Gallery {...sampleGallery} columns={2} images={manyImages.slice(0, 4)} /> },
  { id: 7, type: "Gallery", node: make("Gallery") },
  { id: 8, type: "Gallery", node: <Gallery {...sampleGallery} columns={4} images={manyImages.slice(0, 8)} /> },
  ...["Video", "Before / after", "Divider", "Quote", "Metrics", "Spacer"].map((type, index) => ({ id: 9 + index, type, node: make(type) })),
];

const HEADER = "Case study header";

const fieldsFor = (type: string) =>
  type === HEADER ? (
    <>
      <label>
        Slug
        <input type="text" defaultValue="the-new-case-study" />
      </label>
      <label>
        <input type="checkbox" />
        Hidden from the work page
      </label>
    </>
  ) : type === "Video" ? (
    <>
      <label>
        Vimeo link
        <input type="text" defaultValue={sampleVideo.vimeoUrl} />
      </label>
      <label>
        <input type="checkbox" defaultChecked />
        Loop quietly (plays on scroll in)
      </label>
    </>
  ) : (
    <label>
      Link
      <input type="text" defaultValue="https://example.com/" />
    </label>
  );

type Props = { stressed?: boolean; start?: Start; kit?: boolean };

// The CaseStudy fixture with the kit over it, as /edit wires it, and the state a page would keep: what is selected, which layer
// is open, the columns each block was set to and the save status. The pointer menu hangs under the selected block (image tools
// for an image, block tools for the rest) and the status chip holds the page tools. Any change says "Unpublished changes".
// With `kit` off it is the same article with nothing mounted, which the layout check measures against.
function EditPage({ stressed = false, start = null, kit = true }: Props) {
  const [items, setItems] = useState(firstItems);
  const [selected, setSelected] = useState<number | "header" | null>(() =>
    start === "first" ? 1 : start === "image" ? 3 : start === "header" ? "header" : null,
  );
  const [layer, setLayer] = useState<Layer>(null);
  const [tools, setTools] = useState(false);
  const [status, setStatus] = useState<SaveStatus>("saved");
  const [publishing, setPublishing] = useState(false);
  const next = useRef(100);
  const stage = useRef<HTMLDivElement>(null);
  const [anchor, setAnchor] = useState<Box | null>(null);
  // In the editor the canvas is an iframe, so the kit never hears a press inside it. Here the canvas shares the document, so a
  // press inside it is marked for the tick it lasts, and the menu's outside press skips it.
  const inCanvas = useRef(false);

  // The stand-in measures the selected block's frame in the top window, and again as the page scrolls or the frame changes size.
  useLayoutEffect(() => {
    const frame = selected === null ? null : stage.current?.querySelector<HTMLElement>(".editor-frame");
    if (!frame) return;
    const read = () => {
      const { top, left, width, height } = frame.getBoundingClientRect();
      setAnchor({ top, left, width, height });
    };
    read();
    const watch = new ResizeObserver(read);
    watch.observe(frame);
    window.addEventListener("scroll", read, true);
    window.addEventListener("resize", read);
    return () => {
      watch.disconnect();
      window.removeEventListener("scroll", read, true);
      window.removeEventListener("resize", read);
    };
  }, [selected, items]);

  const at = items.findIndex((item) => item.id === selected);
  const chosen = items[at];
  // What the settings popover is about: the chosen block, or the header, which is not one of the items.
  const named = chosen?.type ?? (selected === "header" ? HEADER : undefined);
  const change = (update: Item[]) => {
    setItems(update);
    setStatus("unpublished");
  };
  const select = (id: number | "header" | null) => {
    setSelected(id);
    setLayer(null);
  };
  const setColumns = (id: number, columns: Columns) => change(items.map((item) => (item.id === id ? { ...item, columns } : item)));
  const move = (direction: "up" | "down") => {
    const to = at + (direction === "up" ? -1 : 1);
    if (!chosen || to < 0 || to >= items.length) return;
    const moved = [...items];
    [moved[at], moved[to]] = [moved[to], moved[at]];
    change(moved);
  };
  const insertAfter = (index: number, type: string) => {
    const id = next.current++;
    change(items.toSpliced(index + 1, 0, { id, type, size: type === "Image" ? "inline" : undefined, node: make(type) }));
    select(id);
  };
  const toggle = (name: "page" | "settings") => setLayer((now) => (now === name ? null : name));
  // The pointer menu: Settings opens its popover, and the moves reorder the page.
  const menuAct = (action: BarAction) => {
    if (action === "settings") toggle(action);
    else if (action === "up" || action === "down") move(action);
  };
  // The status chip: a press opens or closes the page tools (and the page menu with them), Page opens the menu above them.
  const chipAct = (action: BarAction | "tools") => {
    if (action === "tools") {
      setTools((was) => !was);
      setLayer((now) => (now === "page" ? null : now));
    } else if (action === "page") toggle(action);
    else if (action === "publish") {
      setPublishing(true);
      setTimeout(() => {
        setPublishing(false);
        setStatus("live");
      }, 600);
    }
  };
  // Esc from the menu with no popover open, or a press outside it: the open layer closes first, and only with none open does
  // the block deselect. A press inside the canvas is not one (see inCanvas).
  const fold = () => {
    if (inCanvas.current) return;
    if (layer) setLayer(null);
    else select(null);
  };

  const title = stressed ? stress.title : sampleHeader.title;
  const header = (
    <CaseStudyHeader
      title={title}
      client={sampleHeader.client}
      role={sampleHeader.role}
      year={sampleHeader.year}
      summary={renderRichText(sampleHeader.summary)}
      cover={sampleHeader.cover}
    />
  );
  // The add line under a block, and the picker it opens: only the line whose picker is the open layer shows it.
  const picking = typeof layer === "object" && layer ? layer.picker : undefined;
  const picker = (where: number | "header", index: number) => (
    <AddBlockLine onAdd={() => setLayer(picking === where ? null : { picker: where })} open={picking === where}>
      {picking === where && <BlockPicker types={blockTypes} onPick={(type) => insertAfter(index, type)} onClose={() => setLayer(null)} />}
    </AddBlockLine>
  );
  // Esc closes the open layer first, and only with none open does it deselect. A layer closed this way leaves the block selected.
  const closeOrDeselect = () => {
    if (!layer) return select(null);
    setLayer(null);
    return false as const;
  };
  // A block's name: its alt, or its place among the blocks of its own type, or just its type (the kit's `blockLabel`).
  const labelOf = (item: Item) => {
    const same = items.filter((other) => other.type === item.type);
    return blockLabel(item.type, { alt: item.alt, index: same.indexOf(item) + 1, total: same.length });
  };
  // The header keeps its place, so its frame is fixed and has nothing to report.
  const headerFrame = (node: ReactNode, line: ReactNode) => (
    <BlockFrame key="header" fixed selected={selected === "header"} after={line} label={HEADER} onSelect={() => select("header")} onDeselect={closeOrDeselect}>
      {node}
    </BlockFrame>
  );
  const frame = (item: Item, line: ReactNode) => (
    <BlockFrame
      key={item.id}
      selected={selected === item.id}
      after={line}
      label={labelOf(item)}
      {...item.columns}
      onSelect={() => select(item.id)}
      onDeselect={closeOrDeselect}
      onResize={(next) => setColumns(item.id, next)}
      onMove={move}
      onDragStart={() => {}}
      onDrag={() => {}}
      onDragEnd={() => {}}
    >
      {item.node}
    </BlockFrame>
  );

  // The page's edit root: the kit holds no layer state and there is no global key listener, so this element routes Esc from any
  // canvas stop (a "+", another block's frame, a control inside a block) to the open layer, as the menu does from its controls.
  // A key that a layer, the menu or a frame already used has stopped before it gets here.
  return (
    <div ref={stage} onKeyDown={(event) => layer && onEscape(() => setLayer(null))(event)}>
      {kit && (
        <>
          <PointerMenu
            mode={chosen?.type === "Image" ? "image" : "block"}
            anchor={selected === null ? null : anchor}
            canMoveUp={at > 0}
            canMoveDown={at >= 0 && at < items.length - 1}
            settingsOpen={layer === "settings"}
            onAction={menuAct}
            onOutside={fold}
          >
            {layer === "settings" && named && (
              <SettingsPopover title={`${named} block · Settings`} onClose={() => setLayer(null)}>
                {fieldsFor(named)}
              </SettingsPopover>
            )}
          </PointerMenu>
          <StatusChip status={status} publishing={publishing} toolsOpen={tools} pageOpen={layer === "page"} onAction={chipAct}>
            {layer === "page" && <PageMenu title={title} onAction={() => setLayer(null)} onDelete={() => setLayer(null)} onClose={() => setLayer(null)} />}
          </StatusChip>
        </>
      )}
      <main
        className="seam case-study"
        onPointerDownCapture={() => {
          inCanvas.current = true;
          setTimeout(() => {
            inCanvas.current = false;
          });
        }}
      >
        <article>
          {kit ? headerFrame(header, picker("header", -1)) : header}
          {items.map((item, index) => (kit ? frame(item, picker(item.id, index)) : <Fragment key={item.id}>{item.node}</Fragment>))}
        </article>
      </main>
    </div>
  );
}

const meta = {
  title: "Editor/Whole page in edit mode",
  component: EditPage,
  parameters: { layout: "fullscreen" },
} satisfies Meta<typeof EditPage>;

export default meta;
type Story = StoryObj<typeof meta>;

type PlayContext = Parameters<NonNullable<Story["play"]>>[0];

const WIDE = () => window.innerWidth >= 768;
const firstImage = (canvasElement: HTMLElement) => canvasElement.querySelector<HTMLElement>(".block-image")!;

// The walk starts here: the page as a visitor sees it, with the status chip over it and nothing selected, so no menu is hung.
export const WholePage: Story = {
  play: async ({ canvas, canvasElement }) => {
    await loadAllImages(canvasElement);
    await expect(canvas.getByRole("button", { name: "Saved · draft" })).toBeVisible();
    await expect(canvasElement.querySelector(".editor-frame")).toBeNull();
    await expect(canvasElement.querySelectorAll(".editor-chip")).toHaveLength(1);
    await expect(canvasElement.querySelector(".editor-pointer")).toBeNull();
  },
};

// The core task, pressed through: the first captioned image made wider by its right corner point, then deselected with Esc. The
// image tools hold no Inline, Wide or Full. Under 768 a block is full width and has no points, so only from 768 up does the chip
// say "Unpublished changes".
export const FirstPictureWider: Story = {
  play: async ({ canvas, canvasElement, userEvent }) => {
    await loadAllImages(canvasElement);
    await userEvent.click(firstImage(canvasElement).querySelector("img")!);
    await expect(canvas.getByRole("group", { name: "Image tools" })).toBeVisible();
    for (const name of ["Inline", "Wide", "Full"]) await expect(canvas.queryByRole("button", { name })).toBeNull();
    if (WIDE()) {
      const before = firstImage(canvasElement).getBoundingClientRect().width;
      canvas.getAllByRole("button", { name: "Resize right edge" })[0].focus();
      await userEvent.keyboard("{ArrowRight}");
      await waitFor(() => expect(firstImage(canvasElement).getBoundingClientRect().width).toBeGreaterThan(before + 1));
    }
    canvasElement.querySelectorAll<HTMLElement>(".editor-pick")[3].focus();
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(canvas.queryByRole("group", { name: "Image tools" })).toBeNull());
    if (WIDE()) await expect(canvas.getByRole("button", { name: "Unpublished changes" })).toBeVisible();
  },
};

// Presses Tab (or Shift+Tab) until the focused control is the one `match` names. The page has about sixty stops, so it gives up at 150.
const tabTo = async (userEvent: PlayContext["userEvent"], match: (el: Element) => boolean, shift = false) => {
  for (let step = 0; step < 150 && !match(document.activeElement!); step++) await userEvent.keyboard(shift ? "{Shift>}{Tab}{/Shift}" : "{Tab}");
  await expect(match(document.activeElement!)).toBe(true);
};
const called = (name: string) => (el: Element) => el.getAttribute("aria-label") === name || el.textContent === name;
// The three images on the page tell their frames apart: the first by its alt, the second by its place, the third by its cut alt.
const imageNames = [
  blockLabel("Image", { alt: sampleImage.image.alt, index: 1, total: 3 }),
  blockLabel("Image", { index: 2, total: 3 }),
  blockLabel("Image", { alt: stress.alt, index: 3, total: 3 }),
];
const firstImageName = imageNames[0];

// The core task by keyboard alone: Tab to the first captioned image, Enter selects it (the menu reads Image tools), Move down from
// the menu (the image tools hold no size control), Esc to deselect. Esc on the frame deselects and gives focus back to the frame.
export const KeyboardOnly: Story = {
  play: async ({ canvas, canvasElement, userEvent }: PlayContext) => {
    await loadAllImages(canvasElement);
    // Tab follows the page: from the chip, the last of the chrome, the header's frame, the "+" under it, the next block's frame,
    // its "+", then a block's frame ahead of the link inside it.
    canvasElement.querySelector<HTMLElement>(".editor-chip .editor-btn")!.focus();
    const stops: string[] = [];
    for (let step = 0; step < 6; step++) {
      await userEvent.tab();
      stops.push(document.activeElement!.getAttribute("aria-label") ?? document.activeElement!.textContent!);
    }
    await expect(stops).toEqual(["Case study header", "Add block", "Section heading", "Add block", "Text", "link"]);
    await tabTo(userEvent, called(firstImageName));
    await expect(document.activeElement).toBe(canvasElement.querySelectorAll(".editor-pick")[3]);
    await userEvent.keyboard("{Enter}");
    await expect(canvas.getByRole("group", { name: "Image tools" })).toBeVisible();
    await waitFor(() => expect(canvas.getByText(`${firstImageName} selected`)).toBeInTheDocument());
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(canvas.queryByRole("group", { name: "Image tools" })).toBeNull());
    await expect(document.activeElement).toBe(canvasElement.querySelectorAll(".editor-pick")[3]);
    await userEvent.keyboard(" ");
    await expect(canvas.getByRole("group", { name: "Image tools" })).toBeVisible();
    await tabTo(userEvent, called("Move down"), true);
    await userEvent.keyboard("{Enter}");
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(canvas.queryByRole("group", { name: "Image tools" })).toBeNull());
    await expect(canvas.getByRole("button", { name: "Unpublished changes" })).toBeVisible();
  },
};

// Esc with the settings popover open, from the canvas: from the selected block's frame, from another block's frame, from a "+"
// and from a control inside a block. Each closes the popover alone, the block stays selected, and focus is on Settings
// for the frame's own Esc and for the popover's own return (the one that opened it).
export const SettingsEscCanvas: Story = {
  args: { start: "first" },
  play: async ({ canvas, canvasElement, userEvent }: PlayContext) => {
    const settings = canvas.getByRole("button", { name: "Settings" });
    const picks = canvasElement.querySelectorAll<HTMLElement>(".editor-pick");
    const attempt = async (from: HTMLElement) => {
      // A press on the menu keeps focus where it was, so the opener is the control focused before the press.
      settings.focus();
      await userEvent.click(settings);
      await expect(canvas.getByRole("dialog")).toBeVisible();
      from.focus();
      await userEvent.keyboard("{Escape}");
      await expect(canvas.queryByRole("dialog")).toBeNull();
      await expect(canvas.getByRole("group", { name: "Block tools" })).toBeVisible();
    };
    await attempt(picks[1]);
    await expect(settings).toHaveFocus();
    await attempt(canvas.getAllByRole("button", { name: "Add block" })[0]);
    await expect(settings).toHaveFocus();
    await attempt(picks[3]);
    await attempt(canvasElement.querySelector<HTMLElement>(".rich-text a")!);
    if (WIDE()) {
      await attempt(canvas.getAllByRole("button", { name: "Resize left edge" })[0]);
      await expect(settings).toHaveFocus();
      await attempt(canvas.getByRole("button", { name: "Move block" }));
      await expect(settings).toHaveFocus();
    }
  },
};

// With the picker open and focus on a menu control, Esc closes the picker, not the menu: the block stays selected and focus is
// back on the "+". A press on the picker's own padding keeps focus inside it, and Esc from there closes it too.
export const PickerEscFromMenu: Story = {
  args: { start: "first" },
  play: async ({ canvas, userEvent }: PlayContext) => {
    const add = canvas.getAllByRole("button", { name: "Add block" })[1];
    await userEvent.click(add);
    await expect(canvas.getByRole("dialog", { name: "Add block" })).toBeVisible();
    canvas.getByRole("button", { name: "Duplicate" }).focus();
    await userEvent.keyboard("{Escape}");
    await expect(canvas.queryByRole("dialog")).toBeNull();
    await expect(canvas.getByRole("group", { name: "Block tools" })).toBeVisible();
    await expect(add).toHaveFocus();
    await userEvent.click(add);
    const dialog = canvas.getByRole("dialog", { name: "Add block" });
    await userEvent.click(dialog);
    await expect(dialog).toHaveFocus();
    await userEvent.keyboard("{Escape}");
    await expect(canvas.queryByRole("dialog")).toBeNull();
    await expect(add).toHaveFocus();
  },
};

// The settings popover: a press on its title or padding keeps focus in the dialog, so Esc still closes it and focus is on Settings.
export const SettingsPaddingEsc: Story = {
  args: { start: "first" },
  play: async ({ canvas, userEvent }: PlayContext) => {
    const settings = canvas.getByRole("button", { name: "Settings" });
    settings.focus();
    await userEvent.click(settings);
    const dialog = canvas.getByRole("dialog");
    await userEvent.click(canvas.getByRole("heading", { name: /Settings/ }));
    await expect(dialog).toHaveFocus();
    await userEvent.keyboard("{Escape}");
    await expect(canvas.queryByRole("dialog")).toBeNull();
    await expect(settings).toHaveFocus();
    await expect(canvas.getByRole("group", { name: "Block tools" })).toBeVisible();
  },
};

// The header's Settings opens its popover with the slug and the hidden box.
export const HeaderSettings: Story = {
  args: { start: "header" },
  play: async ({ canvas, userEvent }: PlayContext) => {
    await userEvent.click(canvas.getByRole("button", { name: "Settings" }));
    await expect(canvas.getByRole("dialog", { name: "Case study header block · Settings" })).toBeVisible();
    await expect(canvas.getByRole("textbox", { name: "Slug" })).toHaveFocus();
    await expect(canvas.getByRole("checkbox", { name: "Hidden from the work page" })).toBeVisible();
  },
};

// Esc with focus on a menu control closes the popover first and returns focus to Settings; the block stays selected.
// A second Esc folds the menu.
export const SettingsEsc: Story = {
  args: { start: "header" },
  play: async ({ canvas, userEvent }: PlayContext) => {
    const settings = canvas.getByRole("button", { name: "Settings" });
    settings.focus();
    await userEvent.click(settings);
    await expect(canvas.getByRole("dialog")).toBeVisible();
    canvas.getByRole("button", { name: "Duplicate" }).focus();
    await userEvent.keyboard("{Escape}");
    await expect(canvas.queryByRole("dialog")).toBeNull();
    await expect(settings).toHaveFocus();
    await expect(canvas.getByRole("group", { name: "Block tools" })).toBeVisible();
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(canvas.queryByRole("group", { name: "Block tools" })).toBeNull());
  },
};

// Selecting a block hangs the one menu under it, and the chip stays where it was.
export const BlockSelected: Story = {
  args: { start: "image" },
  play: async ({ canvas, canvasElement }) => {
    await loadAllImages(canvasElement);
    await expect(canvas.getByRole("group", { name: "Image tools" })).toBeVisible();
    await expect(canvasElement.querySelectorAll(".editor-bar")).toHaveLength(1);
    await expect(canvasElement.querySelectorAll(".editor-pointer")).toHaveLength(1);
    await expect(canvasElement.querySelectorAll(".editor-chip")).toHaveLength(1);
    await expect(canvasElement.querySelectorAll(".editor-frame")).toHaveLength(1);
  },
};

// The first block cannot move up: the menu's Move up reads disabled and does nothing.
export const Disabled: Story = {
  args: { start: "first" },
  play: async ({ canvas, userEvent }) => {
    const up = canvas.getByRole("button", { name: "Move up" });
    await expect(canvas.getByRole("group", { name: "Block tools" })).toBeVisible();
    await expect(up).toHaveAttribute("aria-disabled", "true");
    await userEvent.click(up);
    await expect(canvas.getByRole("button", { name: "Move down" })).not.toHaveAttribute("aria-disabled");
  },
};

// The case study title at its longest (71 characters) as the headline, with the header selected: the frame wraps the headline.
export const LongestString: Story = {
  args: { stressed: true, start: "header" },
  play: async ({ canvasElement }) => {
    await loadAllImages(canvasElement);
    const title = canvasElement.querySelector("h1")!.getBoundingClientRect();
    const frame = canvasElement.querySelector(".editor-frame")!.getBoundingClientRect();
    await expect(frame.right - 2).toBeGreaterThanOrEqual(title.right - 1);
    await expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(document.documentElement.clientWidth);
    // The longest alt in the repo is cut in its block's name: 60 characters and an ellipsis.
    const cut = canvasElement.querySelectorAll<HTMLElement>(".editor-pick")[5].getAttribute("aria-label")!;
    await expect(cut).toBe(imageNames[2]);
    await expect(cut).toBe(`Image: ${stress.alt.slice(0, 60)}…`);
  },
};

// The header's frame is fixed: its outline, its Tab stop and "Case study header selected", and nothing that moves or resizes it.
// Tab goes from the frame into the header, then to the add line, with no handle or point between.
export const HeaderSelected: Story = {
  args: { start: "header" },
  play: async ({ canvas, canvasElement, userEvent }: PlayContext) => {
    await loadAllImages(canvasElement);
    const frame = canvasElement.querySelector(".editor-frame")!;
    await expect(frame).not.toBeNull();
    await expect(frame.querySelectorAll("button")).toHaveLength(0);
    await expect(canvas.queryByRole("button", { name: "Move block" })).toBeNull();
    await expect(canvas.queryByRole("button", { name: /Resize/ })).toBeNull();
    await waitFor(() => expect(canvas.getByText(`${HEADER} selected`)).toBeInTheDocument());
    // Only the name line: no columns line is ever said, whatever the width.
    await expect(canvasElement.querySelectorAll(".editor-block")[0].querySelectorAll("[role=status]")).toHaveLength(1);
    const stop = canvas.getByRole("button", { name: HEADER });
    stop.focus();
    const stops: string[] = [];
    for (let step = 0; step < 6 && stops.at(-1) !== "Add block"; step++) {
      await userEvent.tab();
      stops.push(document.activeElement!.getAttribute("aria-label") ?? document.activeElement!.textContent!);
    }
    await expect(stops.at(-1)).toBe("Add block");
    await expect(stops.some((name) => /Move block|Resize/.test(name))).toBe(false);
  },
};

// Same-type blocks are told apart by name: an alt, a place among the type ("Image 2 of 3"), or the bare name for a block alone.
export const NamedBlocks: Story = {
  play: async ({ canvas, canvasElement }: PlayContext) => {
    await loadAllImages(canvasElement);
    const names = [...canvasElement.querySelectorAll(".editor-pick")].map((pick) => pick.getAttribute("aria-label")!);
    await expect(names).toHaveLength(15);
    await expect(new Set(names).size).toBe(names.length);
    await expect(names.slice(0, 3)).toEqual([HEADER, "Section heading", "Text"]);
    await expect(names.slice(3, 6)).toEqual(imageNames);
    await expect(names.slice(6, 9)).toEqual(["Gallery 1 of 3", "Gallery 2 of 3", "Gallery 3 of 3"]);
    await expect(names[9]).toBe("Video");
    await expect(canvas.getByRole("button", { name: imageNames[1] })).toBeVisible();
  },
};

// Criterion 44: every block's box is the same with the kit mounted as without it. The same page is drawn again with nothing
// mounted, in the same width, and each block is measured from its own article's top left. A block is selected, so its frame is on.
export const LayoutUnchanged: Story = {
  args: { start: "image" },
  play: async ({ canvasElement }) => {
    const main = canvasElement.querySelector("main")!;
    await loadAllImages(main);
    const host = canvasElement.appendChild(document.createElement("div"));
    const plain = createRoot(host);
    flushSync(() => plain.render(<EditPage kit={false} />));
    const bare = host.querySelector("main")!;
    await loadAllImages(bare);
    const boxes = (root: Element, selector: string) => {
      const origin = root.querySelector("article")!.getBoundingClientRect();
      return [...root.querySelectorAll(selector)].map((el) => {
        const box = el.getBoundingClientRect();
        return [box.left - origin.left, box.top - origin.top, box.width, box.height].map((n) => Math.round(n * 100) / 100);
      });
    };
    const [kit, without] = [boxes(main, "article > .editor-block > .editor-pick + *"), boxes(bare, "article > *")];
    plain.unmount();
    host.remove();
    await expect(kit).toHaveLength(15);
    // Name each block that moved, so a miss says which one and by how much.
    const moved = kit.flatMap((box, index) => (box.join() === without[index].join() ? [] : [`block ${index}: ${box.join(" ")} against ${without[index].join(" ")}`]));
    expect(moved, moved.join("; ")).toEqual([]);
  },
};

// Only one layer at a time: opening the page menu, the settings popover or the picker closes the one that was open.
export const OneLayer: Story = {
  args: { start: "first" },
  play: async ({ canvas, canvasElement, userEvent }: PlayContext) => {
    const layers = () => canvasElement.querySelectorAll('[role="menu"], [role="dialog"]').length;
    await userEvent.click(canvas.getByRole("button", { name: "Settings" }));
    await expect(canvas.getByRole("dialog", { name: "Section heading block · Settings" })).toBeVisible();
    await expect(layers()).toBe(1);
    await userEvent.click(canvas.getAllByRole("button", { name: "Add block" })[1]);
    await expect(canvas.getByRole("dialog", { name: "Add block" })).toBeVisible();
    await expect(layers()).toBe(1);
    await userEvent.keyboard("{Escape}");
    await expect(layers()).toBe(0);
  },
};

// Adding a block: "+" on a seam, a pick, and the new block is selected with the status changed.
export const AddABlock: Story = {
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getAllByRole("button", { name: "Add block" })[0]);
    await userEvent.type(canvas.getByRole("combobox"), "quote");
    await userEvent.keyboard("{Enter}");
    await expect(canvas.queryByRole("dialog")).toBeNull();
    await expect(canvas.getByRole("group", { name: "Block tools" })).toBeVisible();
    canvas.getByRole("button", { name: "Duplicate" }).focus();
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(canvas.queryByRole("group", { name: "Block tools" })).toBeNull());
    await expect(canvas.getByRole("button", { name: "Unpublished changes" })).toBeVisible();
  },
};

// Moving a block with the handle's keys moves it one place and changes the status.
export const MoveWithHandle: Story = {
  args: { start: "image" },
  play: async ({ canvas, canvasElement, userEvent }) => {
    if (!WIDE()) return;
    const before = canvasElement.querySelector(".editor-block .block-image")!.closest(".editor-block")!.previousElementSibling;
    canvas.getByRole("button", { name: "Move block" }).focus();
    await userEvent.keyboard("{ArrowUp}");
    await waitFor(() => expect(canvasElement.querySelector(".editor-block .block-image")!.closest(".editor-block")!.nextElementSibling).toBe(before));
  },
};

// Criterion 5: the names number by position on the page, so they follow a move. The first image (named by its alt) moves down past
// the one with no alt, which becomes "Image 1 of 3", and the names are still all different.
export const NamesFollowMove: Story = {
  args: { start: "image" },
  play: async ({ canvas, canvasElement, userEvent }) => {
    if (!WIDE()) return;
    const names = () => [...canvasElement.querySelectorAll(".editor-pick")].map((pick) => pick.getAttribute("aria-label")!);
    await expect(names().slice(3, 6)).toEqual(imageNames);
    canvas.getByRole("button", { name: "Move block" }).focus();
    await userEvent.keyboard("{ArrowDown}");
    await waitFor(() => expect(names().slice(3, 6)).toEqual([blockLabel("Image", { index: 1, total: 3 }), imageNames[0], imageNames[2]]));
    await expect(new Set(names()).size).toBe(names().length);
  },
};
