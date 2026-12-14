import { useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import type { Decorator, Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, waitFor, within } from "storybook/test";
import { CaseStudyHeader } from "@/components/blocks/CaseStudyHeader";
import { Image as ImageBlock } from "@/components/blocks/Image";
import { SectionHeading } from "@/components/blocks/SectionHeading";
import type { BarAction, Mark, SaveStatus } from "@/components/editor/types";
import { PageMenu } from "@/components/editor/PageMenu";
import { PointerMenu, StatusChip, type Box, type ElementMode } from "@/components/editor/PointerMenu";
import { SettingsPopover } from "@/components/editor/SettingsPopover";
import { renderRichText } from "@/lib/puck/rich-text";
import { sampleHeader, sampleImage, sampleSectionHeading } from "./fixtures";
import { caseStudyFrame } from "./frame";
import { expectFocusRing, tokenColor } from "./focus-ring";
import { loadAllImages } from "./measure";

// Pointer menu, part 1 (docs/specs/pointer-menu.md): the tools under the selected element and the status chip. The stand-in
// below does the cms window's wiring: it measures the element and sends its box, folds on an outside press, and keeps the edits.
const ALL_MARKS: Mark[] = ["h2", "h3", "bold", "italic", "link", "list", "quote", "clear"];
// What each mode measures: for text the title or paragraph inside its target, for an image or a block the whole block, with
// its caption, so the menu never covers it.
const PART: Partial<Record<ElementMode, string>> = { text: "h1, p" };
const measured = (picked: HTMLElement, mode: ElementMode) =>
  (PART[mode] && picked.querySelector<HTMLElement>(PART[mode])) || picked;

type Layer = "settings" | "link";
type DemoProps = {
  // "page": the case study as a stand-in page. "high" and "low": one element near the top or the bottom of the window.
  layout?: "page" | "high" | "low" | "corner";
  start?: ElementMode | null;
  layer?: Layer | null;
  status?: SaveStatus;
  // The chip's `publishing` prop and Publish's `canPublish`, as the cms window would hand them.
  publishing?: boolean;
  canPublish?: boolean;
  tools?: boolean;
  page?: boolean;
  // The study's Settings, opened from Page > Settings: a tall popover above the chip.
  pageSettings?: boolean;
  disabled?: BarAction[];
  // Marks that start on.
  on?: Mark[];
  // An element that keeps its place (the case study cover).
  fixed?: boolean;
};

const boxOf = (element: Element): Box => {
  const { top, left, width, height } = element.getBoundingClientRect();
  return { top, left, width, height };
};

function Demo({ layout = "page", start = null, layer: firstLayer = null, status: firstStatus = "unpublished", publishing: firstPublishing = false, canPublish = true, tools: firstTools = false, page: firstPage = false, pageSettings = false, disabled, on = [], fixed }: DemoProps) {
  const stage = useRef<HTMLDivElement>(null);
  const [mode, setMode] = useState(start);
  const [anchor, setAnchor] = useState<Box | null>(null);
  const [layer, setLayer] = useState(firstLayer);
  const [bold, setBold] = useState(false);
  const [status, setStatus] = useState(firstStatus);
  const [publishing, setPublishing] = useState(firstPublishing);
  const [tools, setTools] = useState(firstTools);
  const [page, setPage] = useState(firstPage);

  // The stand-in measures the picked element in the top window, and again as the page scrolls or the element changes size.
  useLayoutEffect(() => {
    const picked = mode && stage.current?.querySelector<HTMLElement>(`[data-pick="${mode}"]`);
    const part = picked && measured(picked, mode!);
    if (!part) return;
    const read = () => setAnchor(boxOf(part));
    read();
    const watch = new ResizeObserver(read);
    watch.observe(part);
    window.addEventListener("scroll", read, true);
    window.addEventListener("resize", read);
    return () => {
      watch.disconnect();
      window.removeEventListener("scroll", read, true);
      window.removeEventListener("resize", read);
    };
  }, [mode]);

  const fold = () => {
    setMode(null);
    setLayer(null);
  };
  const act = (action: BarAction) => {
    if (action === "bold") setBold((on) => !on);
    if (action === "settings" || action === "link") setLayer((open) => (open === action ? null : action));
  };
  const chipAct = (action: BarAction | "tools") => {
    if (action === "tools") {
      setTools(!tools);
      setPage(false);
    }
    if (action === "page") setPage(!page);
    if (action === "publish") {
      setPublishing(true);
      setTimeout(() => {
        setPublishing(false);
        setStatus("live");
      }, 400);
    }
  };

  // A press on an element picks it. In the editor the canvas is an iframe and the kit never hears these presses.
  const pick = (next: ElementMode) => ({
    "data-pick": next,
    tabIndex: 0,
    onPointerDown: (event: PointerEvent) => {
      event.stopPropagation();
      setMode(next);
      setLayer(null);
    },
    onKeyDown: (event: KeyboardEvent) => {
      if (event.key !== "Enter") return;
      setMode(next);
      setLayer(null);
    },
  });
  const title = sampleHeader.title;
  const at = { high: { top: 120, left: 16 }, low: { bottom: 24, left: 16 }, corner: { bottom: 90, right: 16 } }[layout === "page" ? "high" : layout];
  const alone = { position: "absolute", width: "min(300px, calc(100% - 32px))", ...at } as const;

  return (
    <div ref={stage}>
      {layout === "page" ? (
        <>
          <div className="editor-block" {...pick("text")} style={{ fontWeight: bold ? 700 : undefined }}>
            <CaseStudyHeader title={title} client={sampleHeader.client} role={sampleHeader.role} year={sampleHeader.year} summary={renderRichText(sampleHeader.summary)} cover={sampleHeader.cover} />
          </div>
          <div className="editor-block" {...pick("image")}>
            <ImageBlock {...sampleImage} />
          </div>
          <div className="editor-block" {...pick("block")}>
            <SectionHeading {...sampleSectionHeading} />
          </div>
        </>
      ) : (
        <div {...pick(start ?? "text")} style={alone}>
          {(start ?? "text") === "text" && <p>The scheduler replaced three calendars and a paper list.</p>}
          {start === "image" && <ImageBlock {...sampleImage} />}
          {start === "block" && <SectionHeading {...sampleSectionHeading} />}
        </div>
      )}
      <PointerMenu
        mode={mode ?? "text"}
        anchor={mode ? anchor : null}
        onOutside={fold}
        onAction={act}
        marks={ALL_MARKS}
        activeMarks={bold ? [...on, "bold"] : on}
        canMoveUp={disabled ? !disabled.includes("up") : true}
        disabled={disabled}
        fixed={fixed}
        settingsOpen={layer === "settings"}
      >
        {layer === "settings" && (
          <SettingsPopover title="Block settings" onClose={() => setLayer(null)}>
            <label>
              Slug
              <input defaultValue="atlas" />
            </label>
          </SettingsPopover>
        )}
        {layer === "link" && (
          <form
            className="editor-layer editor-surface"
            style={{ display: "grid", gap: 8, padding: 12, width: 320 }}
            onMouseDown={(event) => event.stopPropagation()}
            onSubmit={(event) => event.preventDefault()}
          >
            <label style={{ display: "grid", gap: 8 }}>
              Link address
              <input className="editor-input" defaultValue="https://example.com" />
            </label>
            <button type="submit" className="editor-btn" onClick={() => setLayer(null)}>
              Set link
            </button>
          </form>
        )}
      </PointerMenu>
      <StatusChip status={status} publishing={publishing} canPublish={canPublish} canUndo toolsOpen={tools} pageOpen={page} onAction={chipAct}>
        {pageSettings && <StudySettings />}
        {page && !pageSettings && <PageMenu title={title} onAction={() => setPage(false)} onDelete={() => setPage(false)} onClose={() => setPage(false)} />}
      </StatusChip>
    </div>
  );
}

// The study's settings as lib/puck/settings.tsx lays them out, without Puck: six fields, Hover line last.
function StudySettings() {
  return (
    <SettingsPopover title="Case study · Settings" onClose={() => {}}>
      <label>
        Slug
        <input type="text" defaultValue="atlas" readOnly />
      </label>
      <p>Set when the study was made. Renaming comes later.</p>
      <label>
        <input type="checkbox" />
        Hidden from the work page
      </label>
      <label>
        Order on the work page
        <input type="text" inputMode="numeric" defaultValue="0" />
      </label>
      <label>
        Promise, first part
        <input type="text" />
      </label>
      <label>
        Promise, second part
        <input type="text" />
      </label>
      <label>
        Hover line
        <input type="text" />
      </label>
    </SettingsPopover>
  );
}

const meta = {
  title: "Editor/PointerMenu",
  component: Demo,
  parameters: { layout: "fullscreen" },
} satisfies Meta<typeof Demo>;

export default meta;
type Story = StoryObj<typeof meta>;

const rect = (element: Element) => element.getBoundingClientRect();
const menuOf = (root: HTMLElement) => root.querySelector<HTMLElement>(".editor-pointer")!;
const chipOf = (root: HTMLElement) => root.querySelector<HTMLElement>(".editor-chip")!;
const partOf = (root: HTMLElement, mode: ElementMode) => measured(root.querySelector<HTMLElement>(`[data-pick="${mode}"]`)!, mode);
const overlap = (a: DOMRect, b: DOMRect) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
const WIDE = () => window.innerWidth >= 768;

// Criteria 2 and 16: 8px under the element's box (or over it), left edges aligned, kept whole in the window, never over the
// element and never over the chip.
async function expectPlaced(root: HTMLElement, mode: ElementMode, side: "under" | "over") {
  await waitFor(() => {
    const [menu, part] = [rect(menuOf(root)), rect(partOf(root, mode))];
    const left = Math.max(8, Math.min(part.left, window.innerWidth - menu.width - 8));
    expect(Math.abs(menu.left - left), `left ${menu.left}, wanted ${left}`).toBeLessThanOrEqual(1);
    expect(menu.right).toBeLessThanOrEqual(window.innerWidth - 8 + 1);
    expect(Math.abs(side === "under" ? menu.top - (part.bottom + 8) : menu.bottom - (part.top - 8)), `${side}: menu ${menu.top}-${menu.bottom}, element ${part.top}-${part.bottom}`).toBeLessThanOrEqual(1);
    expect(overlap(menu, part)).toBe(false);
    expect(overlap(menu, rect(chipOf(root)))).toBe(false);
    expect(menuOf(root).dataset.side).toBe(side);
  });
}

export const TextMenuUnder: Story = {
  args: { layout: "high", start: "text" },
  play: async ({ canvas, canvasElement }) => {
    await expect(canvas.getByRole("group", { name: "Text tools" })).toBeVisible();
    await expectPlaced(canvasElement, "text", "under");
    // The tools are the old bar's text mode, and nothing is a Done.
    await expect(canvas.getByRole("button", { name: "Bold" })).toBeVisible();
    await expect(canvas.queryByRole("button", { name: "Done" })).toBeNull();
    // It said its name once, and the element keeps focus: nothing in the menu has it.
    await expect(canvasElement.querySelectorAll("[aria-live=polite]")[0]).toHaveTextContent("Text tools");
    await expect(menuOf(canvasElement).contains(document.activeElement)).toBe(false);
  },
};

export const TextMenuAbove: Story = {
  args: { layout: "low", start: "text" },
  play: async ({ canvasElement }) => expectPlaced(canvasElement, "text", "over"),
};

export const ImageMenuUnder: Story = {
  args: { layout: "high", start: "image" },
  play: async ({ canvas, canvasElement }) => {
    await expect(canvas.getByRole("group", { name: "Image tools" })).toBeVisible();
    // The corner points are the one way to size an image: no Inline, Wide or Full.
    for (const name of ["Inline", "Wide", "Full"]) await expect(canvas.queryByRole("button", { name })).toBeNull();
    const names = within(menuOf(canvasElement)).getAllByRole("button").map((button) => button.getAttribute("aria-label") ?? button.textContent);
    await expect(names).toEqual(["Replace image", "Alt text", "Caption", "Move up", "Move down", "Duplicate", "Delete"]);
    await expectPlaced(canvasElement, "image", "under");
  },
};

// The case study cover keeps its place: Replace image and Alt text only (docs/specs/hero-fixed.md, criterion 3).
export const CoverTools: Story = {
  args: { layout: "high", start: "image", fixed: true },
  play: async ({ canvas, canvasElement }) => {
    await expect(canvas.getByRole("group", { name: "Image tools" })).toBeVisible();
    const names = within(menuOf(canvasElement)).getAllByRole("button").map((button) => button.getAttribute("aria-label") ?? button.textContent);
    await expect(names).toEqual(["Replace image", "Alt text"]);
    await expectPlaced(canvasElement, "image", "under");
  },
};

export const BlockMenuUnder: Story = {
  args: { layout: "high", start: "block" },
  play: async ({ canvas, canvasElement }) => {
    await expect(canvas.getByRole("group", { name: "Block tools" })).toBeVisible();
    await expectPlaced(canvasElement, "block", "under");
  },
};

// Criterion 16: where the menu would meet the chip, it sits above the element.
export const MeetsTheChip: Story = {
  args: { layout: "corner", start: "text" },
  play: async ({ canvasElement }) => expectPlaced(canvasElement, "text", "over"),
};

// Criterion 3: the menu follows its element as the page scrolls, also when the element is partly out of view.
export const MenuScrolled: Story = {
  decorators: [caseStudyFrame],
  args: { layout: "page", start: "text" },
  play: async ({ canvas, canvasElement }) => {
    await loadAllImages(canvasElement);
    await expect(canvas.getByRole("group", { name: "Text tools" })).toBeVisible();
    const gap = () => rect(menuOf(canvasElement)).top - rect(partOf(canvasElement, "text")).bottom;
    await waitFor(() => expect(gap()).toBeCloseTo(8, 0));
    window.scrollTo(0, 120);
    await waitFor(() => expect(window.scrollY).toBeGreaterThan(0));
    // The title is partly above the window now, and the menu rides with it, still 8px under it and never pinned to the edge.
    await waitFor(() => expect(gap()).toBeCloseTo(8, 0));
    await expect(rect(partOf(canvasElement, "text")).top).toBeLessThan(120);
    await expect(rect(menuOf(canvasElement)).top).toBeCloseTo(rect(partOf(canvasElement, "text")).bottom + 8, 0);
  },
};

// The menu folded after a press on the page ground: nothing of it shows or takes a Tab stop, and the edit is kept.
export const Folded: Story = {
  args: { layout: "high", start: "text" },
  play: async ({ canvas, canvasElement, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Bold" }));
    await userEvent.click(canvasElement);
    await waitFor(() => expect(canvas.queryByRole("group", { name: "Text tools" })).toBeNull());
    await expect(getComputedStyle(menuOf(canvasElement)).visibility).toBe("hidden");
    await expect(canvas.queryByRole("group", { name: "Page tools" })).toBeNull();
  },
};

// Criterion 4: a press on anything that is not an element folds the menu and keeps every edit. Esc with no layer open does too.
export const FoldFlow: Story = {
  decorators: [caseStudyFrame],
  args: { layout: "page" },
  play: async ({ canvas, canvasElement, userEvent }) => {
    await loadAllImages(canvasElement);
    const title = partOf(canvasElement, "text");
    await userEvent.click(title);
    await expect(canvas.getByRole("group", { name: "Text tools" })).toBeVisible();
    await userEvent.click(canvas.getByRole("button", { name: "Bold" }));
    await expect(canvas.getByRole("button", { name: "Bold" })).toHaveAttribute("aria-pressed", "true");
    // The press on the menu went no further than a hold: focus is not in it.
    await expect(menuOf(canvasElement).contains(document.activeElement)).toBe(false);
    // A press on the page ground folds it, with nothing said.
    await userEvent.click(canvasElement);
    await waitFor(() => expect(canvas.queryByRole("group", { name: "Text tools" })).toBeNull());
    await expect(canvasElement.querySelectorAll("[aria-live=polite]")[0]).toHaveTextContent("");
    // The edit is kept: the menu comes back on the title with Bold still on.
    await userEvent.click(title);
    await expect(await canvas.findByRole("button", { name: "Bold" })).toHaveAttribute("aria-pressed", "true");
    // Esc from a control in the menu folds it as well, and an empty press never opens the page tools.
    canvas.getByRole("button", { name: "Bold" }).focus();
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(canvas.queryByRole("group", { name: "Text tools" })).toBeNull());
    await expect(canvas.queryByRole("group", { name: "Page tools" })).toBeNull();
    // A press on another element moves the menu there.
    await userEvent.click(partOf(canvasElement, "image"));
    await expect(await canvas.findByRole("group", { name: "Image tools" })).toBeVisible();
    await userEvent.click(partOf(canvasElement, "block"));
    await expect(await canvas.findByRole("group", { name: "Block tools" })).toBeVisible();
    await expect(canvas.queryByRole("group", { name: "Image tools" })).toBeNull();
  },
};

// Criterion 1: Tab then Enter selects an element, and the menu opens with focus left on the element.
export const KeyboardSelect: Story = {
  args: { layout: "high", start: null },
  play: async ({ canvas, canvasElement, userEvent }) => {
    await userEvent.tab();
    await expect(canvasElement.querySelector("[data-pick]")).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    await expect(canvas.getByRole("group", { name: "Text tools" })).toBeVisible();
    await expect(canvasElement.querySelector("[data-pick]")).toHaveFocus();
  },
};

// Criterion 6 and the link layer: it hangs under a menu that sits under its element, left-aligned with the menu.
export const LinkLayerUnderMenu: Story = {
  args: { layout: "high", start: "text", layer: "link" },
  play: async ({ canvasElement }) => {
    await waitFor(() => {
      const [menu, form] = [rect(menuOf(canvasElement)), rect(canvasElement.querySelector("form.editor-layer")!)];
      expect(Math.abs(form.left - menu.left)).toBeLessThanOrEqual(1);
      expect(Math.abs(form.top - (menu.bottom + 8))).toBeLessThanOrEqual(1);
    });
    // The standalone field wears the kit's field look with the 2px corner.
    const input = canvasElement.querySelector<HTMLElement>("input.editor-input")!;
    await expect(getComputedStyle(input).borderTopLeftRadius).toBe("2px");
    await expect(parseFloat(getComputedStyle(input).minHeight)).toBeGreaterThanOrEqual(44);
  },
};

export const SettingsUnderMenu: Story = {
  args: { layout: "high", start: "block", layer: "settings" },
  play: async ({ canvasElement }) => {
    await waitFor(() => {
      const [menu, popover] = [rect(menuOf(canvasElement)), rect(canvasElement.querySelector(".editor-popover")!)];
      expect(Math.abs(popover.left - menu.left)).toBeLessThanOrEqual(1);
      expect(Math.abs(popover.top - (menu.bottom + 8))).toBeLessThanOrEqual(1);
    });
  },
};

// A layer hangs on the side away from the element: above a menu that sits over its element.
export const SettingsAboveMenu: Story = {
  args: { layout: "low", start: "block", layer: "settings" },
  play: async ({ canvasElement }) => {
    await waitFor(() => {
      const [menu, popover] = [rect(menuOf(canvasElement)), rect(canvasElement.querySelector(".editor-popover")!)];
      expect(menuOf(canvasElement).dataset.side).toBe("over");
      expect(Math.abs(popover.bottom - (menu.top - 8))).toBeLessThanOrEqual(1);
    });
  },
};

// Criterion 12: Esc closes the top layer only, then the menu. Reached by Tab and Enter, so focus goes back to Settings.
export const EscapeLayerThenMenu: Story = {
  args: { layout: "high", start: "block" },
  play: async ({ canvas, userEvent }) => {
    const settings = canvas.getByRole("button", { name: "Settings" });
    settings.focus();
    await userEvent.keyboard("{Enter}");
    await expect(canvas.getByRole("dialog")).toBeVisible();
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(canvas.queryByRole("dialog")).toBeNull());
    await expect(canvas.getByRole("group", { name: "Block tools" })).toBeVisible();
    await expect(settings).toHaveFocus();
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(canvas.queryByRole("group", { name: "Block tools" })).toBeNull());
  },
};

// Selected is weight: H2 and Bold at 700 at full strength, the rest of the text tools resting at 62 percent, no fill.
export const SelectedFirst: Story = {
  args: { layout: "high", start: "text", on: ["h2", "bold"] },
  play: async ({ canvas }) => {
    const h2 = canvas.getByRole("button", { name: "H2" });
    const h3 = canvas.getByRole("button", { name: "H3" });
    await expect(h2).toHaveAttribute("aria-pressed", "true");
    await expect(getComputedStyle(h2).fontWeight).toBe("700");
    await expect(getComputedStyle(h2).backgroundColor.endsWith(", 0)")).toBe(true);
    await expect(getComputedStyle(h3).fontWeight).toBe("400");
    // 62 percent of the label colour: its alpha.
    await expect(getComputedStyle(h3).color).toMatch(/0\.62\)$/);
  },
};

export const MenuHover: Story = {
  args: { layout: "high", start: "text" },
  parameters: { harness: { hover: '.editor-pointer [aria-label="Bold"]' } },
};

// The ring on a menu control sits 4px inside it, as the held ring does, in the bar's Poured grey.
export const MenuFocus: Story = {
  args: { layout: "high", start: "text" },
  play: async ({ canvas, userEvent }) => {
    const h2 = canvas.getByRole("button", { name: "H2" });
    for (let i = 0; i < 6 && document.activeElement !== h2; i++) await userEvent.tab();
    expectFocusRing(h2, undefined, "--ground");
    await expect(getComputedStyle(h2).outlineOffset).toBe("-4px");
  },
};

// Move up on the first block is disabled by its prop: it keeps focus and fires nothing.
export const MenuDisabled: Story = {
  args: { layout: "high", start: "block", disabled: ["up", "settings"] },
  play: async ({ canvas, userEvent }) => {
    for (const name of ["Move up", "Settings"]) {
      await expect(canvas.getByRole("button", { name })).toHaveAttribute("aria-disabled", "true");
    }
    await userEvent.click(canvas.getByRole("button", { name: "Settings" }));
    await expect(canvas.queryByRole("dialog")).toBeNull();
  },
};

// The title is set in Anton, which has one weight, so the cms window passes disabled: ["bold"]. Bold stays in its place,
// faded like any disabled control, a Tab stop that fires nothing.
export const TitleBoldDisabled: Story = {
  args: { layout: "page", start: "text", disabled: ["bold"] },
  play: async ({ canvas, userEvent }) => {
    const bold = canvas.getByRole("button", { name: "Bold" });
    await expect(bold).toHaveAttribute("aria-disabled", "true");
    await expect(bold).not.toHaveAttribute("aria-pressed", "true");
    await userEvent.click(bold);
    await expect(bold).not.toHaveAttribute("aria-pressed", "true");
    await expect(canvas.getByRole("button", { name: "Italic" })).not.toHaveAttribute("aria-disabled", "true");
  },
};

// The chip: parked 16px from the bottom right, never moving, with the words at 768 and up and its dot alone under.
// `shape` is the dot's data-shape, or null where the chip shows the error glyph and no dot (criteria 6 and 9).
async function expectParked(canvas: Parameters<NonNullable<Story["play"]>>[0]["canvas"], canvasElement: HTMLElement, words: string, shape: string | null) {
  const dot = canvasElement.querySelector<HTMLElement>(".editor-dot");
  await expect(dot?.dataset.shape ?? null).toBe(shape);
  if (dot) await expect([rect(dot).width, rect(dot).height]).toEqual([10, 10]);
  const chip = rect(chipOf(canvasElement));
  await expect(Math.abs(window.innerWidth - chip.right - 16)).toBeLessThanOrEqual(1);
  await expect(Math.abs(window.innerHeight - chip.bottom - 16)).toBeLessThanOrEqual(1);
  const button = canvas.getByRole("button", { name: words });
  await expect(button).toBeVisible();
  const label = canvasElement.querySelector<HTMLElement>(".editor-chip-words")!;
  // Under 768 the words are for a reader and the chip is its 44px dot.
  if (WIDE()) await expect(rect(label).width).toBeGreaterThan(8);
  else {
    await expect(rect(label).width).toBeLessThanOrEqual(1);
    await expect(rect(button).width).toBeGreaterThanOrEqual(44);
  }
  window.scrollTo(0, 50);
  await expect(rect(chipOf(canvasElement)).top).toBe(chip.top);
}

export const ChipSaved: Story = {
  args: { layout: "low", status: "saved" },
  play: ({ canvas, canvasElement }) => expectParked(canvas, canvasElement, "Saved · draft", "solid"),
};

export const ChipUnpublished: Story = {
  args: { layout: "low", status: "unpublished" },
  play: ({ canvas, canvasElement }) => expectParked(canvas, canvasElement, "Unpublished changes", "solid"),
};

export const ChipNotSaved: Story = {
  args: { layout: "low", status: "error" },
  play: ({ canvas, canvasElement }) => expectParked(canvas, canvasElement, "Not saved", null),
};

// Saving is a hollow ring with a 2px edge.
export const ChipSaving: Story = {
  args: { layout: "low", status: "saving" },
  play: async ({ canvas, canvasElement }) => {
    await expectParked(canvas, canvasElement, "Saving", "ring");
    const style = getComputedStyle(canvasElement.querySelector(".editor-dot")!);
    await expect([style.borderTopWidth, style.borderTopStyle]).toEqual(["2px", "solid"]);
  },
};

// Publishing is a dashed 2px ring, whatever the status the chip is in.
export const ChipPublishing: Story = {
  args: { layout: "low", status: "unpublished", publishing: true },
  play: async ({ canvas, canvasElement }) => {
    await expectParked(canvas, canvasElement, "Unpublished changes", "dashed");
    const style = getComputedStyle(canvasElement.querySelector(".editor-dot")!);
    await expect([style.borderTopWidth, style.borderTopStyle]).toEqual(["2px", "dashed"]);
  },
};

// Live is a solid Marking pink dot with a 1px ring in the pill's type color.
export const ChipLive: Story = {
  args: { layout: "low", status: "live" },
  play: async ({ canvas, canvasElement }) => {
    await expectParked(canvas, canvasElement, "Live", "live");
    const style = getComputedStyle(canvasElement.querySelector(".editor-dot")!);
    await expect(style.backgroundColor).toBe(tokenColor("--color-signal"));
    await expect([style.borderTopWidth, style.borderTopColor]).toEqual(["1px", tokenColor("--ground")]);
  },
};

// The page tools with Publish ready: a Marking pink fill, its label Ink, a 1px ring in the pill's type color.
export const PublishReady: Story = {
  args: { layout: "high", tools: true },
  play: async ({ canvas }) => {
    const publish = canvas.getByRole("button", { name: "Publish" });
    const style = getComputedStyle(publish);
    await expect(publish).not.toHaveAttribute("aria-disabled", "true");
    await expect([style.backgroundColor, style.color]).toEqual([tokenColor("--color-signal"), tokenColor("--color-ink")]);
    await expect([style.borderTopWidth, style.borderTopColor]).toEqual(["1px", tokenColor("--ground")]);
    await expect(style.fontWeight).toBe("700");
  },
};

// Publishing: Publish is disabled, no fill and no pink, and the chip's dot is the dashed ring.
export const PublishPublishing: Story = {
  args: { layout: "high", tools: true, publishing: true },
  play: async ({ canvas, canvasElement }) => {
    const publish = canvas.getByRole("button", { name: "Publishing" });
    await expect(publish).toHaveAttribute("aria-disabled", "true");
    await expect(getComputedStyle(publish).backgroundColor).not.toBe(tokenColor("--color-signal"));
    await expect(canvasElement.querySelector<HTMLElement>(".editor-dot")!.dataset.shape).toBe("dashed");
  },
};

// A disabled Publish (here canPublish is false) is as before: no fill, its label at 40 percent inside a 1px outline.
export const PublishDisabled: Story = {
  args: { layout: "high", tools: true, canPublish: false },
  play: async ({ canvas }) => {
    const publish = canvas.getByRole("button", { name: "Publish" });
    const style = getComputedStyle(publish);
    await expect(publish).toHaveAttribute("aria-disabled", "true");
    await expect(style.backgroundColor).not.toBe(tokenColor("--color-signal"));
    await expect([style.borderTopWidth, style.borderTopColor]).toEqual(["1px", tokenColor("--ground")]);
  },
};

// Under the pointer Publish stays Marking pink (Bernardo, Dec 13) and only gains the Ink underscore under its label.
export const PublishHover: Story = {
  args: { layout: "high", tools: true },
  parameters: { harness: { hover: ".editor-fill" } },
};

// Criterion 7: the chip is the only parked thing, and at scroll top it never covers the case study title.
export const ChipOverTitle: Story = {
  decorators: [caseStudyFrame],
  args: { layout: "page" },
  play: async ({ canvas, canvasElement }) => {
    await loadAllImages(canvasElement);
    await expect(canvasElement.querySelectorAll(".editor-chip")).toHaveLength(1);
    await expect(overlap(rect(chipOf(canvasElement)), rect(canvas.getByRole("heading", { level: 1 })))).toBe(false);
  },
};

// The page tools open above the chip: the state as it rests.
export const PageToolsOpen: Story = {
  args: { layout: "high", tools: true },
  play: async ({ canvas, canvasElement }) => {
    await expect(canvas.getByRole("group", { name: "Page tools" })).toBeVisible();
    await waitFor(() => expect(rect(canvas.getByRole("group", { name: "Page tools" })).bottom).toBeLessThanOrEqual(rect(chipOf(canvasElement)).top));
  },
};

// Criteria 8 and 13: a press on the chip opens the page tools above it, named "Page tools", with every control named as before.
export const PageToolsFlow: Story = {
  args: { layout: "high", start: null },
  play: async ({ canvas, canvasElement, userEvent }) => {
    const chip = canvas.getByRole("button", { name: "Unpublished changes" });
    await expect(chip).toHaveAttribute("aria-expanded", "false");
    await userEvent.click(chip);
    await expect(canvas.getByRole("group", { name: "Page tools" })).toBeVisible();
    await expect(chip).toHaveAttribute("aria-expanded", "true");
    await expect(canvasElement.querySelectorAll("[aria-live=polite]")[1]).toHaveTextContent("Page tools");
    const names = [...canvas.getByRole("group", { name: "Page tools" }).querySelectorAll("button")].map((b) => b.getAttribute("aria-label") ?? b.textContent);
    await expect(names).toEqual(["Phone preview", "Tablet preview", "Desktop preview", "Undo", "Redo", "Page", "Publish"]);
    // Above the chip, 8px clear of it, and the whole bar inside the window less 16px each side.
    await waitFor(() => {
      const [tools, parked] = [rect(canvas.getByRole("group", { name: "Page tools" })), rect(chipOf(canvasElement))];
      expect(Math.abs(tools.bottom - (parked.top - 8))).toBeLessThanOrEqual(1);
      expect(tools.left).toBeGreaterThanOrEqual(16 - 1);
      expect(tools.right).toBeLessThanOrEqual(window.innerWidth - 16 + 1);
    });
    // Esc closes them with focus back on the chip; an outside press does too.
    canvas.getByRole("button", { name: "Undo" }).focus();
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(canvas.queryByRole("group", { name: "Page tools" })).toBeNull());
    await expect(chip).toHaveFocus();
    await userEvent.click(chip);
    await userEvent.click(canvasElement);
    await waitFor(() => expect(canvas.queryByRole("group", { name: "Page tools" })).toBeNull());
  },
};

// Criteria 9 and 11: Exit edit mode stays in the Page menu, which hangs above the chip, over the tools. Esc closes it alone.
export const PageMenuOpen: Story = {
  args: { layout: "high", start: null, tools: true, page: true },
  play: async ({ canvas, canvasElement }) => {
    const menu = canvas.getByRole("menu", { name: "Page menu" });
    await expect(canvas.getByRole("menuitem", { name: /Exit edit mode/ })).toBeVisible();
    await waitFor(() => expect(rect(menu).bottom).toBeLessThanOrEqual(rect(canvas.getByRole("group", { name: "Page tools" })).top - 8 + 1));
    await expect(overlap(rect(menu), rect(chipOf(canvasElement)))).toBe(false);
  },
};

// The study's Settings above the chip never pass the window top (8px clear), and scroll inside themselves when the window
// is short, so Hover line, the last field, can be reached. Run it in a 1280x420 window to see the scroll.
export const PageSettingsRoom: Story = {
  args: { layout: "high", start: null, tools: true, pageSettings: true },
  play: async ({ canvas, canvasElement }) => {
    const popover = canvasElement.querySelector<HTMLElement>(".editor-popover")!;
    await waitFor(() => expect(rect(popover).top).toBeGreaterThanOrEqual(8 - 1));
    await expect(rect(popover).bottom).toBeLessThanOrEqual(rect(canvas.getByRole("group", { name: "Page tools" })).top - 8 + 1);
    if (popover.scrollHeight > popover.clientHeight + 1) await expect(getComputedStyle(popover).overflowY).toBe("auto");
    const last = canvas.getByLabelText("Hover line");
    last.scrollIntoView({ block: "nearest" });
    await waitFor(() => {
      const [field, box] = [rect(last), rect(popover)];
      expect(field.top).toBeGreaterThanOrEqual(box.top - 1);
      expect(field.bottom).toBeLessThanOrEqual(box.bottom + 1);
      expect(field.top).toBeGreaterThanOrEqual(0);
    });
  },
};

export const PageMenuEscape: Story = {
  args: { layout: "high", start: null, tools: true, page: true },
  play: async ({ canvas, userEvent }) => {
    await expect(canvas.getByRole("menu", { name: "Page menu" })).toBeVisible();
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(canvas.queryByRole("menu")).toBeNull());
    await expect(canvas.getByRole("group", { name: "Page tools" })).toBeVisible();
  },
};

// Criterion 10: under 768 the page tools span the window less the margin, scroll as the strip did, and open above the chip.
export const PhoneWidth: Story = {
  args: { layout: "high", tools: true, status: "error" },
  play: async ({ canvas, canvasElement }) => {
    const tools = canvas.getByRole("group", { name: "Page tools" });
    await waitFor(() => {
      expect(rect(tools).bottom).toBeLessThanOrEqual(rect(chipOf(canvasElement)).top);
      expect(rect(tools).right).toBeLessThanOrEqual(window.innerWidth - 16 + 1);
      expect(rect(tools).left).toBeGreaterThanOrEqual(16 - 1);
    });
    if (WIDE()) return;
    await waitFor(() => expect(Math.abs(rect(tools).width - (window.innerWidth - 32))).toBeLessThanOrEqual(1));
    await expect(getComputedStyle(canvasElement.querySelector(".editor-scroll")!).scrollSnapType).toContain("mandatory");
  },
};

export const ChipHover: Story = {
  args: { layout: "high" },
  parameters: { harness: { hover: ".editor-chip .editor-btn" } },
};

export const ChipFocus: Story = {
  args: { layout: "high" },
  play: async ({ canvas, userEvent }) => {
    const chip = canvas.getByRole("button", { name: "Unpublished changes" });
    // The chip is the last Tab stop of the edit chrome.
    for (let i = 0; i < 4 && document.activeElement !== chip; i++) await userEvent.tab();
    expectFocusRing(chip, undefined, "--ground");
    await expect(getComputedStyle(chip).outlineOffset).toBe("-4px");
  },
};

// Criterion 15: under reduced motion the menu appears in place and folds with no movement. The harness cannot switch the
// preference, so this reads the stylesheet's own reduce rules.
export const ReducedMotion: Story = {
  args: { layout: "high", start: "text", on: ["bold"] },
  play: async ({ canvasElement }) => {
    const reduce = [...document.styleSheets]
      .flatMap((sheet) => [...sheet.cssRules])
      .filter((rule): rule is CSSMediaRule => rule instanceof CSSMediaRule && rule.conditionText.includes("prefers-reduced-motion: reduce"))
      .flatMap((rule) => [...rule.cssRules].map((inner) => inner.cssText));
    await expect(reduce.some((text) => /\.editor-pointer/.test(text) && /transition: none/.test(text))).toBe(true);
    await expect(canvasElement.querySelector(".editor-pointer")).not.toBeNull();
  },
};

// The core task, pressed through on the stand-in wiring: the title bold, then publish. The chip says Live.
export const WholePage: Story = {
  decorators: [caseStudyFrame as Decorator],
  args: { layout: "page", start: null },
  play: async ({ canvas, canvasElement, userEvent }) => {
    await loadAllImages(canvasElement);
    await expect(canvas.queryByRole("group", { name: "Text tools" })).toBeNull();
    await userEvent.click(canvas.getByRole("heading", { level: 1 }));
    await userEvent.click(canvas.getByRole("button", { name: "Bold" }));
    await expect(canvas.getByRole("button", { name: "Bold" })).toHaveAttribute("aria-pressed", "true");
    await userEvent.click(canvasElement);
    await waitFor(() => expect(canvas.queryByRole("group", { name: "Text tools" })).toBeNull());
    await userEvent.click(canvas.getByRole("button", { name: "Unpublished changes" }));
    await userEvent.click(canvas.getByRole("button", { name: "Publish" }));
    await waitFor(() => expect(canvas.getByRole("button", { name: "Live" })).toBeVisible());
  },
};
