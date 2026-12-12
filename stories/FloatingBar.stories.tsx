import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, fn, waitFor } from "storybook/test";
import { CaseStudyHeader } from "@/components/blocks/CaseStudyHeader";
import { FloatingBar, type BarAction, type BarMode, type Mark } from "@/components/editor/FloatingBar";
import { PageMenu } from "@/components/editor/PageMenu";
import { SettingsPopover } from "@/components/editor/SettingsPopover";
import { renderRichText } from "@/lib/puck/rich-text";
import { sampleHeader } from "./fixtures";
import { caseStudyFrame } from "./frame";
import { expectFocusRing } from "./focus-ring";

const ALL_MARKS: Mark[] = ["h2", "h3", "bold", "italic", "link", "list", "quote", "clear"];
const MODES: BarMode[] = ["page", "text", "image", "block"];

const meta = {
  title: "Editor/FloatingBar",
  component: FloatingBar,
  parameters: { layout: "fullscreen" },
  args: { mode: "page", onAction: fn(), onDone: fn(), onExit: fn() },
} satisfies Meta<typeof FloatingBar>;

export default meta;
type Story = StoryObj<typeof meta>;

const names = (canvas: { getAllByRole: (role: string) => HTMLElement[] }) =>
  canvas.getAllByRole("button").map((button) => button.getAttribute("aria-label") ?? button.textContent);

// The strip rests by CSS snap, shows each control whole or not at all, and hints at more with a chevron cell
// that sits flush against the pinned end. The scroll here stands in for a thumb; the component writes none.
async function expectWholeControls(canvasElement: HTMLElement) {
  const find = (selector: string) => canvasElement.querySelector<HTMLElement>(selector)!;
  const [strip, bar, cell, pinned] = [".editor-scroll", ".editor-bar", ".editor-more", ".editor-pinned"].map(find);
  const chevron = () => getComputedStyle(cell.querySelector("svg")!).display !== "none";
  const check = () => {
    const box = strip.getBoundingClientRect();
    for (const control of strip.querySelectorAll(".editor-btn")) {
      const { left, right } = control.getBoundingClientRect();
      const whole = left >= box.left - 1 && right <= box.right + 1;
      const label = control.getAttribute("aria-label") ?? control.textContent;
      expect(whole || right <= box.left + 1 || left >= box.right - 1, `${label} ${left}-${right} in strip ${box.left}-${box.right} (${bar.dataset.more})`).toBe(true);
    }
  };
  // The strip, the cell and the pinned end meet with no bare bar fill between them, and the cell holds the glyph.
  const flush = () => {
    expect(Math.abs(strip.getBoundingClientRect().right - cell.getBoundingClientRect().left)).toBeLessThanOrEqual(1);
    expect(Math.abs(cell.getBoundingClientRect().right - pinned.getBoundingClientRect().left)).toBeLessThanOrEqual(1);
    // The glyph is drawn only where the cell is wide enough for it, never squeezed.
    if (chevron()) expect(cell.getBoundingClientRect().width).toBeGreaterThanOrEqual(24);
    else expect(cell.getBoundingClientRect().width).toBeLessThan(32);
  };
  const atControlEdge = () =>
    expect(
      [...strip.querySelectorAll(".editor-btn")].some((c) => Math.abs(c.getBoundingClientRect().left - strip.getBoundingClientRect().left) <= 1),
      `scrolled to ${strip.scrollLeft}, no control starts at the strip's left`,
    ).toBe(true);
  await waitFor(() => expect(bar.dataset.more).toBeDefined());
  await waitFor(check);
  await expect(getComputedStyle(strip).scrollSnapType).toContain("mandatory");
  if (bar.dataset.more === "none") {
    await expect(chevron()).toBe(false);
    return;
  }
  // At the start there is more to the right, and a right-pointing chevron says so.
  await waitFor(() => expect(bar.dataset.more).toBe("right"));
  await expect(chevron()).toBe(true);
  flush();
  strip.scrollLeft = strip.scrollWidth;
  await waitFor(() => expect(bar.dataset.more).toBe("left"), { timeout: 2000 });
  await waitFor(check);
  atControlEdge();
  flush();
  strip.scrollLeft = 0;
  await waitFor(() => expect(bar.dataset.more).toBe("right"), { timeout: 2000 });
  await waitFor(check);
  // Focus on a control that is out of view brings it in whole, by the browser's focus scroll and the snap.
  const controls = [...strip.querySelectorAll<HTMLElement>(".editor-btn")];
  controls[controls.length - 1].focus();
  await waitFor(() => {
    const [box, last] = [strip.getBoundingClientRect(), controls[controls.length - 1].getBoundingClientRect()];
    expect(last.left).toBeGreaterThanOrEqual(box.left - 1);
    expect(last.right).toBeLessThanOrEqual(box.right + 1);
  }, { timeout: 2000 });
  await waitFor(check);
  // Back to rest, so the picture taken after is the bar at its start.
  controls[controls.length - 1].blur();
  strip.scrollLeft = 0;
  await waitFor(() => expect(bar.dataset.more).toBe("right"), { timeout: 2000 });
  await waitFor(check);
}

// Local state, so the walk and the morph can be tried: the buttons under the bar stand in for selecting a block,
// and Publish shows "Publishing" for a moment, then "Live". The mode prop is where it starts.
// Page opens a bare stand-in layer in the bar's slot; the real page menu is A3's.
function Stateful(args: React.ComponentProps<typeof FloatingBar>) {
  const [mode, setMode] = useState(args.mode);
  const [status, setStatus] = useState(args.status);
  const [publishing, setPublishing] = useState(false);
  const [pageOpen, setPageOpen] = useState(false);
  const close = () => setPageOpen(false);
  const act = (action: BarAction) => {
    args.onAction(action);
    if (action === "page") setPageOpen((open) => !open);
    if (action === "publish") {
      setPublishing(true);
      setTimeout(() => {
        setPublishing(false);
        setStatus("live");
      }, 600);
    }
  };
  return (
    <>
      <FloatingBar
        {...args}
        mode={mode}
        status={status}
        publishing={publishing}
        pageOpen={pageOpen}
        onAction={act}
        onDone={() => {
          args.onDone();
          setMode("page");
        }}
      >
        {pageOpen && <div className="editor-surface editor-layer">An open layer, in the slot under the bar</div>}
      </FloatingBar>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 8, padding: "88px 16px 16px" }}>
        {MODES.map((id) => (
          <button
            key={id}
            type="button"
            className="editor-btn"
            data-switch={id}
            aria-pressed={mode === id}
            onClick={() => {
              setMode(id);
              close();
            }}
          >
            {`${id[0].toUpperCase()}${id.slice(1)} mode`}
          </button>
        ))}
      </div>
    </>
  );
}

export const Default: Story = {
  args: { canUndo: true },
  play: async ({ canvas, canvasElement }) => {
    await expect(canvas.getByRole("group", { name: "Page tools" })).toBeVisible();
    await expect(canvasElement.querySelectorAll(".editor-bar")).toHaveLength(1);
    // Tab order is this order, left to right.
    await expect(names(canvas)).toEqual(["Move bar, bottom centre", "Phone preview", "Tablet preview", "Desktop preview", "Undo", "Redo", "Page", "Publish"]);
    await expect(canvas.getByRole("status")).toHaveTextContent("Saved · draft");
    await expect(canvas.getByRole("button", { name: "Desktop preview" })).toHaveAttribute("aria-pressed", "true");
    await expect(canvas.getByRole("button", { name: "Tablet preview" })).toHaveAttribute("aria-pressed", "false");
  },
};

// The harness moves a real pointer onto the control: it trades the two colors.
export const Hover: Story = { args: { canUndo: true }, parameters: { harness: { hover: '[aria-label="Tablet preview"]' } } };

// Tab reaches the grip, then the first tool, each ringed in --ground inside it. Publish is a Poured grey fill, so its ring
// is --fg.
export const Focus: Story = {
  play: async ({ canvas, userEvent }) => {
    await userEvent.tab();
    expectFocusRing(canvas.getByRole("button", { name: "Move bar, bottom centre" }), undefined, "--ground");
    await userEvent.tab();
    expectFocusRing(canvas.getByRole("button", { name: "Phone preview" }), undefined, "--ground");
    for (let i = 0; i < 6; i++) await userEvent.tab();
    expectFocusRing(canvas.getByRole("button", { name: "Publish" }), undefined, "--fg");
  },
};

// A mark that is on: a 1px Poured grey outline and aria-pressed.
export const Active: Story = {
  args: { mode: "text", marks: ALL_MARKS, activeMarks: ["bold", "link"] },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("button", { name: "Bold" })).toHaveAttribute("aria-pressed", "true");
    await expect(canvas.getByRole("button", { name: "Link" })).toHaveAttribute("aria-pressed", "true");
    await expect(canvas.getByRole("button", { name: "Italic" })).toHaveAttribute("aria-pressed", "false");
  },
};

// The first block: Move up is disabled by its prop, keeps focus and fires nothing.
export const Disabled: Story = {
  args: { mode: "block", canMoveUp: false },
  play: async ({ canvas, userEvent, args }) => {
    const up = canvas.getByRole("button", { name: "Move up" });
    await expect(up).toHaveAttribute("aria-disabled", "true");
    await userEvent.click(up);
    await expect(args.onAction).not.toHaveBeenCalled();
    await expect(canvas.getByRole("button", { name: "Move down" })).not.toHaveAttribute("aria-disabled");
    // The label fades, not the box, so a focus ring on it keeps full strength.
    await expect(getComputedStyle(up).opacity).toBe("1");
    await expect(getComputedStyle(up).color).not.toBe(getComputedStyle(canvas.getByRole("button", { name: "Move down" })).color);
  },
};

export const ErrorState: Story = {
  name: "Error",
  args: { status: "error", canUndo: true },
  play: async ({ canvas, canvasElement, userEvent, args }) => {
    await expect(canvas.getByRole("status")).toHaveTextContent("Not saved");
    // The pinned end holds the status, Try again and Publish whole inside the bar, with the strip ending where it begins.
    // Read again until the bar's width has settled.
    await waitFor(() => {
      const rect = (selector: string) => canvasElement.querySelector(selector)!.getBoundingClientRect();
      const [bar, pinned] = [rect(".editor-bar"), rect(".editor-pinned")];
      expect(rect(".editor-scroll").right).toBeLessThanOrEqual(pinned.left + 1);
      const parts = [canvas.getByRole("status"), canvas.getByRole("button", { name: "Try again" }), canvas.getByRole("button", { name: "Publish" })];
      for (const part of parts) {
        expect(part.getBoundingClientRect().left).toBeGreaterThanOrEqual(pinned.left - 1);
        expect(part.getBoundingClientRect().right).toBeLessThanOrEqual(bar.right + 1);
      }
    });
    await userEvent.click(canvas.getByRole("button", { name: "Try again" }));
    await expect(args.onAction).toHaveBeenCalledWith("retry");
  },
};

export const NotSaved: Story = { args: { status: "error" } };

// Publish reads "Publishing" and keeps its place in the tab order while it waits.
export const Waiting: Story = {
  args: { status: "unpublished", publishing: true },
  play: async ({ canvas, userEvent, args }) => {
    const publish = canvas.getByRole("button", { name: "Publishing" });
    await expect(publish).toHaveAttribute("aria-disabled", "true");
    await userEvent.click(publish);
    await expect(args.onAction).not.toHaveBeenCalled();
  },
};

export const PageMode: Story = { args: { device: "tablet", canUndo: true, canRedo: true, status: "unpublished" } };

// The widest page bar: "Not saved" with Try again beside Publish, every control live. Image mode, the widest of all, is its own story.
export const LongestString: Story = {
  args: { status: "error", device: "desktop", canUndo: true, canRedo: true },
  play: ({ canvasElement }) => expectWholeControls(canvasElement),
};

export const SavedDraft: Story = { args: { status: "saved" } };

export const Saving: Story = { args: { status: "saving" } };

export const UnpublishedChanges: Story = { args: { status: "unpublished" } };

export const Live: Story = {
  args: { status: "live" },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("status")).toHaveTextContent("Live");
    await expect(canvas.getByRole("button", { name: "Publish" })).toHaveAttribute("aria-disabled", "true");
  },
};

// The bar morph's film starts from this story: the mode switch under the bar stands in for selecting text.
export const TextMode: Story = {
  args: { mode: "text", marks: ALL_MARKS },
  render: (args) => <Stateful {...args} />,
  play: async ({ canvas, canvasElement }) => {
    await expect(canvas.getAllByRole("button").slice(0, 9).map((b) => b.getAttribute("aria-label") ?? b.textContent)).toEqual([
      "Move bar, bottom centre", "H2", "H3", "Bold", "Italic", "Link", "List", "Quote", "Clear",
    ]);
    await expect(canvas.getByRole("button", { name: "Done" })).toBeVisible();
    // Headings | bold, italic, link | list, quote | clear, then Done.
    await expect([...canvasElement.querySelectorAll(".editor-group")].map((group) => group.children.length)).toEqual([2, 3, 2, 1]);
    await expectWholeControls(canvasElement);
  },
};

// A heading block passes no List, so none shows; Quote stays in its group.
export const TextModeHeadingBlock: Story = {
  args: { mode: "text", marks: ["h2", "h3", "bold", "italic", "link", "quote", "clear"], activeMarks: ["h2"] },
  play: async ({ canvas, canvasElement }) => {
    await expect(canvas.queryByRole("button", { name: "List" })).toBeNull();
    await expect([...canvasElement.querySelectorAll(".editor-group")].map((group) => group.children.length)).toEqual([2, 3, 1, 1]);
    await expect(canvas.getByRole("button", { name: "H2" })).toHaveAttribute("aria-pressed", "true");
  },
};

// The widest bar: no label wraps, and from 768 up the controls fit with nothing to scroll.
// Under 768 they scroll sideways and Done stays at the right end.
export const ImageMode: Story = {
  args: { mode: "image", size: "wide" },
  play: async ({ canvas, canvasElement }) => {
    const bar = canvasElement.querySelector<HTMLElement>(".editor-bar")!;
    for (const button of canvas.getAllByRole("button")) expect(button.getBoundingClientRect().height).toBeLessThan(60);
    // The bar's width follows its track, so it may still be moving to a font that has just loaded.
    if (window.innerWidth >= 768) await waitFor(() => expect(bar.scrollWidth).toBeLessThanOrEqual(bar.clientWidth));
    else {
      const done = canvas.getByRole("button", { name: "Done" }).getBoundingClientRect();
      await expect(done.right).toBeLessThanOrEqual(bar.getBoundingClientRect().right + 1);
      // Nothing is drawn under Done: the strip ends where the pinned end begins.
      await expect(canvasElement.querySelector(".editor-scroll")!.getBoundingClientRect().right).toBeLessThanOrEqual(done.left + 1);
    }
    await expect(canvas.getByRole("button", { name: "Wide" })).toHaveAttribute("aria-pressed", "true");
    await expect(canvas.getByRole("button", { name: "Inline" })).toHaveAttribute("aria-pressed", "false");
    await expectWholeControls(canvasElement);
  },
};

export const BlockMode: Story = { args: { mode: "block" } };

// Image mode with every named control disabled: the label at 40 percent, aria-disabled, still a Tab stop, nothing fired.
// Wide matches `size`, so it is disabled and still pressed.
export const ImageModeDisabled: Story = {
  args: { mode: "image", size: "wide", disabled: ["replace", "alt", "caption", "inline", "wide", "full"] },
  play: async ({ canvas, userEvent, args }) => {
    for (const name of ["Replace image", "Alt text", "Caption", "Inline", "Wide", "Full"]) {
      const control = canvas.getByRole("button", { name });
      await expect(control).toHaveAttribute("aria-disabled", "true");
      await userEvent.click(control);
    }
    await expect(args.onAction).not.toHaveBeenCalled();
    await expect(canvas.getByRole("button", { name: "Wide" })).toHaveAttribute("aria-pressed", "true");
    await expect(canvas.getByRole("button", { name: "Duplicate" })).not.toHaveAttribute("aria-disabled");
    canvas.getByRole("button", { name: "Caption" }).focus();
    await expect(canvas.getByRole("button", { name: "Caption" })).toHaveFocus();
  },
};

export const BlockModeDisabled: Story = {
  args: { mode: "block", disabled: ["settings"] },
  play: async ({ canvas, userEvent, args }) => {
    const settings = canvas.getByRole("button", { name: "Settings" });
    await expect(settings).toHaveAttribute("aria-disabled", "true");
    await userEvent.click(settings);
    await expect(args.onAction).not.toHaveBeenCalled();
  },
};

// canPublish false: Publish shows the disabled look, keeps focus and fires nothing.
export const PublishBlocked: Story = {
  args: { status: "unpublished", canPublish: false },
  play: async ({ canvas, userEvent, args }) => {
    const publish = canvas.getByRole("button", { name: "Publish" });
    await expect(publish).toHaveAttribute("aria-disabled", "true");
    await userEvent.click(publish);
    await expect(args.onAction).not.toHaveBeenCalled();
    publish.focus();
    await expect(publish).toHaveFocus();
  },
};

// Over the Ink header wall the bar keeps its Poured grey outline, so it still reads.
export const BarOverHeaderWall: Story = {
  decorators: [caseStudyFrame],
  args: { status: "unpublished" },
  render: (args) => (
    <>
      <FloatingBar {...args} />
      <CaseStudyHeader
        title={sampleHeader.title}
        client={sampleHeader.client}
        role={sampleHeader.role}
        year={sampleHeader.year}
        summary={renderRichText(sampleHeader.summary)}
        cover={sampleHeader.cover}
      />
    </>
  ),
};

// Changing the mode changes the one bar in place and announces the new mode.
export const ModeMorph: Story = {
  args: { mode: "page", marks: ALL_MARKS },
  render: (args) => <Stateful {...args} />,
  play: async ({ canvas, canvasElement, userEvent }) => {
    const bar = canvasElement.querySelector(".editor-bar");
    await userEvent.click(canvas.getByRole("button", { name: "Text mode" }));
    await waitFor(() => expect(canvas.getByRole("button", { name: "Done" })).toBeVisible());
    await expect(canvasElement.querySelectorAll(".editor-bar")).toHaveLength(1);
    await expect(canvasElement.querySelector(".editor-bar")).toBe(bar);
    await expect(canvas.getByRole("group", { name: "Text tools" })).toBe(bar);
    await expect(canvasElement.querySelector("[aria-live=polite]")).toHaveTextContent("Text tools");
    await expect(getComputedStyle(bar!).transitionDuration).toBe("0.32s");
  },
};

// With a layer open in the slot, Esc in the bar asks the parent to close it and fires neither onExit nor onDone.
// Under 768 the Page button may rest past the strip's edge. No script scrolls it: the browser's own focus scroll
// brings it into view when it takes focus or a press, and the snap rests it whole.
export const EscapeClosesLayer: Story = {
  args: { status: "unpublished" },
  render: (args) => <Stateful {...args} />,
  play: async ({ canvas, canvasElement, userEvent, args }) => {
    const page = canvas.getByRole("button", { name: "Page" });
    const layer = () => canvas.queryByText("An open layer, in the slot under the bar");
    await userEvent.click(page);
    await expect(layer()).toBeVisible();
    if (window.innerWidth < 768) {
      // Read the strip inside the wait too: its width is still pouring (or the font still landing) on the first frames.
      const strip = () => canvasElement.querySelector(".editor-scroll")!.getBoundingClientRect();
      await waitFor(() => {
        expect(page.getBoundingClientRect().right).toBeLessThanOrEqual(strip().right + 1);
        expect(page.getBoundingClientRect().left).toBeGreaterThanOrEqual(strip().left - 1);
      });
    }
    await userEvent.keyboard("{Escape}");
    await expect(layer()).toBeNull();
    await userEvent.click(page);
    canvas.getByRole("button", { name: "Publish" }).focus();
    await userEvent.keyboard("{Escape}");
    await expect(layer()).toBeNull();
    await expect(args.onExit).not.toHaveBeenCalled();
    // With nothing open, Esc leaves.
    await userEvent.keyboard("{Escape}");
    await expect(args.onExit).toHaveBeenCalledTimes(1);
  },
};

// Esc with focus in the bar and nothing open: Done in the tool modes, Exit in page mode. The kit discards nothing.
export const EscapeInTextMode: Story = {
  args: { mode: "text", marks: ALL_MARKS },
  play: async ({ userEvent, args }) => {
    await userEvent.tab();
    await userEvent.keyboard("{Escape}");
    await expect(args.onDone).toHaveBeenCalledTimes(1);
    await expect(args.onExit).not.toHaveBeenCalled();
  },
};

export const EscapeInPageMode: Story = {
  play: async ({ userEvent, args }) => {
    await userEvent.tab();
    await userEvent.keyboard("{Escape}");
    await expect(args.onExit).toHaveBeenCalledTimes(1);
    await expect(args.onDone).not.toHaveBeenCalled();
  },
};

// The walk starts here with nothing pressed: it opens on "Unpublished changes", and a publish shows "Publishing", then "Live".
export const PublishFlow: Story = {
  args: { status: "unpublished", canUndo: true },
  render: (args) => <Stateful {...args} />,
};

// The same story, pressed by a play function that checks each step.
export const PublishFlowSteps: Story = {
  ...PublishFlow,
  play: async ({ canvas, userEvent }) => {
    await expect(canvas.getByRole("status")).toHaveTextContent("Unpublished changes");
    await userEvent.click(canvas.getByRole("button", { name: "Publish" }));
    await expect(canvas.getByRole("button", { name: "Publishing" })).toHaveAttribute("aria-disabled", "true");
    await waitFor(() => expect(canvas.getByRole("status")).toHaveTextContent("Live"));
    await expect(canvas.getByRole("button", { name: "Publish" })).toHaveAttribute("aria-disabled", "true");
  },
};

// Editor polish 1. The page menu hangs under Page, its left edge at Page's, pulled left only as far as keeps it inside the
// bar. (Its keys are in the PageMenu stories.)
function WithMenu(args: React.ComponentProps<typeof FloatingBar>) {
  const [open, setOpen] = useState(true);
  return (
    <FloatingBar {...args} pageOpen={open} onAction={(action) => action === "page" && setOpen((was) => !was)}>
      {open && <PageMenu title={sampleHeader.title} onAction={() => setOpen(false)} onDelete={() => setOpen(false)} onClose={() => setOpen(false)} />}
    </FloatingBar>
  );
}

export const PageMenuUnderPage: Story = {
  args: { status: "unpublished", canUndo: true },
  render: (args) => <WithMenu {...args} />,
  play: async ({ canvas, canvasElement }) => {
    const menu = canvas.getByRole("menu", { name: "Page menu" });
    const page = canvas.getByRole("button", { name: "Page" });
    const placed = () => {
      const wrap = canvasElement.querySelector(".editor-bar-wrap")!.getBoundingClientRect();
      const [at, under] = [menu.getBoundingClientRect(), page.getBoundingClientRect()];
      // Under Page, or as near as the bar's width allows, and never past the bar's right edge or the screen's.
      const fits = Math.abs(at.left - under.left) <= 1 || Math.abs(at.right - wrap.right) <= 1;
      expect(fits, `menu ${at.left}-${at.right}, Page at ${under.left}, bar ends ${wrap.right}`).toBe(true);
      expect(at.left).toBeGreaterThanOrEqual(wrap.left - 1);
      expect(at.right).toBeLessThanOrEqual(wrap.right + 1);
      expect(at.right).toBeLessThanOrEqual(document.documentElement.clientWidth);
    };
    await waitFor(placed);
    // And it stays placed once the bar's width has poured and the strip has settled.
    await new Promise((done) => setTimeout(done, 600));
    placed();
  },
};

// At phone width (the 375 shot) the pinned end, with the longest status, leaves the strip room for at least one whole control.
export const PhoneFit: Story = {
  args: { status: "error", canUndo: true },
  play: async ({ canvasElement }) => {
    const strip = canvasElement.querySelector(".editor-scroll")!;
    await waitFor(() => expect(strip.getBoundingClientRect().width).toBeGreaterThanOrEqual(44));
    const bar = canvasElement.querySelector(".editor-bar")!.getBoundingClientRect();
    await expect(bar.right).toBeLessThanOrEqual(document.documentElement.clientWidth);
    for (const label of canvasElement.querySelectorAll(".editor-pinned .editor-btn, .editor-save")) {
      await expect(label.scrollWidth).toBeLessThanOrEqual(label.clientWidth + 1);
    }
  },
};

// Editor polish 1, criterion 16. The bar and the menu hanging from it lift off the page on the one shadow, over the case
// study title it would otherwise sit flat on. Ink in both themes: in dark it still darkens, it never glows.
const INK = [17, 17, 16];

// A computed color, as rgb()/rgba() or as color(srgb r g b / a) from color-mix, back to its 0-255 channels.
const channels = (color: string) =>
  color.includes("srgb")
    ? color.slice(color.indexOf("srgb") + 5).split(/[\s/)]+/).slice(0, 3).map((v) => Math.round(Number(v) * 255))
    : color.slice(color.indexOf("(") + 1).split(/[,\s)]+/).slice(0, 3).map(Number);

function OverTitle(args: React.ComponentProps<typeof FloatingBar>) {
  return (
    <>
      <WithMenu {...args} />
      <CaseStudyHeader
        title={sampleHeader.title}
        client={sampleHeader.client}
        role={sampleHeader.role}
        year={sampleHeader.year}
        summary={renderRichText(sampleHeader.summary)}
        cover={sampleHeader.cover}
      />
    </>
  );
}

const expectShadow = async (canvasElement: HTMLElement) => {
  for (const surface of canvasElement.querySelectorAll(".editor-bar, .editor-menu")) {
    const shadow = getComputedStyle(surface).boxShadow;
    await expect(shadow, surface.className).not.toBe("none");
    // Every layer of it is Ink at some alpha, and nothing else.
    const colors = shadow.match(/(?:rgba?|color)\([^)]*\)/g) ?? [];
    await expect(colors, shadow).toHaveLength(2);
    for (const color of colors) await expect(channels(color), color).toEqual(INK);
  }
};

export const ShadowLight: Story = {
  decorators: [caseStudyFrame],
  globals: { theme: "light" },
  args: { status: "unpublished", canUndo: true },
  render: (args) => <OverTitle {...args} />,
  play: ({ canvasElement }) => expectShadow(canvasElement),
};

export const ShadowDark: Story = {
  decorators: [caseStudyFrame],
  globals: { theme: "dark" },
  args: { status: "unpublished", canUndo: true },
  render: (args) => <OverTitle {...args} />,
  play: ({ canvasElement }) => expectShadow(canvasElement),
};

// ==== Movable bar, PR 1 ====
// The bar sits at one of six spots, bottom centre to start. Each story starts there (the preview clears the kept spot);
// a spot story keeps its own spot first, as a reload would find it.
const WIDE = () => window.innerWidth >= 768;
const keep = (spot: string) => () => {
  localStorage.setItem("editor-bar-spot", spot);
};
const wrapOf = (root: HTMLElement) => root.querySelector<HTMLElement>(".editor-bar-wrap")!;
const gripOf = (root: HTMLElement) => root.querySelector<HTMLButtonElement>(".editor-grip")!;
// The bar's box once any glide has ended.
const settled = async (root: HTMLElement) => {
  await waitFor(() => expect(getComputedStyle(wrapOf(root)).translate).toMatch(/^(none|0px( 0px)?)$/), { timeout: 2000 });
  return wrapOf(root).getBoundingClientRect();
};
// Where a spot puts the bar: 16px from its window edge, at the margin on its side, or centred.
const expectAt = async (root: HTMLElement, row: "top" | "bottom", column: "left" | "centre" | "right") => {
  const box = await settled(root);
  const { clientWidth, clientHeight } = document.documentElement;
  if (row === "top") await expect(Math.round(box.top)).toBe(16);
  else await expect(Math.round(clientHeight - box.bottom)).toBe(16);
  const margin = parseFloat(getComputedStyle(wrapOf(root)).left);
  if (!WIDE() || column === "centre") await expect(Math.abs(box.left - (clientWidth - box.right))).toBeLessThanOrEqual(1);
  else if (column === "left") await expect(Math.round(box.left)).toBe(Math.round(margin));
  else await expect(Math.round(clientWidth - box.right)).toBe(Math.round(margin));
  await expect(gripOf(root)).toHaveAccessibleName(`Move bar, ${row} ${column}`);
};
const spotStory = (row: "top" | "bottom", column: "left" | "centre" | "right"): Story => ({
  args: { status: "unpublished", canUndo: true },
  beforeEach: keep(`${row} ${column}`),
  play: ({ canvasElement }) => expectAt(canvasElement, row, column),
});

// Criterion 1: with no kept spot, bottom centre.
export const StartsBottomCentre: Story = {
  args: { status: "unpublished", canUndo: true },
  play: async ({ canvasElement }) => {
    await expectAt(canvasElement, "bottom", "centre");
    await expect(canvasElement.querySelector(".editor-bar button")).toBe(gripOf(canvasElement));
  },
};
// The hand check: drag the bar or move it by key, reload, and it is where you left it. No play, and the preview keeps the
// spot here (barSpot "kept"), as /edit does.
export const Spots: Story = {
  args: { status: "unpublished", canUndo: true },
  parameters: { barSpot: "kept" },
};
export const TopLeft = spotStory("top", "left");
export const TopCentre = spotStory("top", "centre");
export const TopRight = spotStory("top", "right");
export const BottomLeft = spotStory("bottom", "left");
export const BottomRight = spotStory("bottom", "right");

export const GripHover: Story = { parameters: { harness: { hover: ".editor-grip" } } };

// On the bar the ring is Poured grey, drawn inside the grip.
export const GripFocus: Story = {
  play: async ({ canvasElement, userEvent }) => {
    await userEvent.tab();
    expectFocusRing(gripOf(canvasElement), undefined, "--ground");
  },
};

// A drag held part way: the bar follows the pointer, with the grabbing cursor, and no easing.
export const Dragging: Story = {
  args: { status: "unpublished", canUndo: true },
  play: async ({ canvasElement, userEvent }) => {
    const grip = gripOf(canvasElement);
    const at = grip.getBoundingClientRect();
    const [x, y] = [at.left + at.width / 2, at.top + at.height / 2];
    await userEvent.pointer([{ keys: "[MouseLeft>]", target: grip, coords: { clientX: x, clientY: y } }, { target: grip, coords: { clientX: x - 40, clientY: y - 200 } }]);
    await expect(wrapOf(canvasElement)).toHaveAttribute("data-dragging");
    await expect(getComputedStyle(grip).cursor).toBe("grabbing");
    await expect(getComputedStyle(wrapOf(canvasElement)).transitionDuration).toBe("0s");
    await expect(Math.round(grip.getBoundingClientRect().top)).toBe(Math.round(at.top - 200));
  },
};

// Criteria 3, 4 and 6: a drag settles at the nearest spot and keeps it; a press that barely moves leaves the bar; a drag
// past the window's edge keeps the bar whole inside it.
export const DragToTopLeft: Story = {
  args: { status: "unpublished", canUndo: true },
  play: async ({ canvasElement, userEvent }) => {
    const grip = gripOf(canvasElement);
    const at = grip.getBoundingClientRect();
    const [x, y] = [at.left + at.width / 2, at.top + at.height / 2];
    await userEvent.pointer([{ keys: "[MouseLeft>]", target: grip, coords: { clientX: x, clientY: y } }, { target: grip, coords: { clientX: x + 2, clientY: y - 2 } }, { keys: "[/MouseLeft]" }]);
    await expectAt(canvasElement, "bottom", "centre");
    await expect(localStorage.getItem("editor-bar-spot")).toBeNull();
    await userEvent.pointer([{ keys: "[MouseLeft>]", target: grip, coords: { clientX: x, clientY: y } }, { target: grip, coords: { clientX: -500, clientY: -500 } }]);
    const held = wrapOf(canvasElement).getBoundingClientRect();
    await expect(Math.round(held.left)).toBe(0);
    await expect(Math.round(held.top)).toBe(0);
    await userEvent.pointer({ keys: "[/MouseLeft]" });
    await expectAt(canvasElement, "top", WIDE() ? "left" : "centre");
    await expect(localStorage.getItem("editor-bar-spot")).toBe(`top ${WIDE() ? "left" : "centre"}`);
  },
};

// Criterion 8: Esc during a drag puts the bar back and runs nothing else.
export const DragEscape: Story = {
  args: { status: "unpublished", canUndo: true },
  play: async ({ canvasElement, userEvent, args }) => {
    const grip = gripOf(canvasElement);
    const at = grip.getBoundingClientRect();
    const [x, y] = [at.left + at.width / 2, at.top + at.height / 2];
    await userEvent.pointer([{ keys: "[MouseLeft>]", target: grip, coords: { clientX: x, clientY: y } }, { target: grip, coords: { clientX: x, clientY: 40 } }]);
    await userEvent.keyboard("{Escape}");
    await userEvent.pointer({ keys: "[/MouseLeft]" });
    await expectAt(canvasElement, "bottom", "centre");
    await expect(args.onExit).not.toHaveBeenCalled();
    await expect(localStorage.getItem("editor-bar-spot")).toBeNull();
  },
};

// Criterion 8 on /edit: the editor holds presses, so focus can stay in the canvas frame through a drag and the Esc lands
// there. It still puts the bar back, and the canvas's own keys (Done, Exit) never see it.
export const DragEscapeInCanvas: Story = {
  args: { status: "unpublished", canUndo: true },
  render: (args) => (
    <>
      <FloatingBar {...args} />
      <iframe title="Canvas" srcDoc="<p contenteditable>Canvas text</p>" style={{ width: 300, height: 120, border: 0 }} />
    </>
  ),
  play: async ({ canvasElement, userEvent }) => {
    const frame = canvasElement.querySelector("iframe")!;
    await waitFor(() => expect(frame.contentDocument?.querySelector("p")).toBeTruthy());
    const inner = frame.contentDocument!;
    const canvasKeys = fn();
    inner.addEventListener("keydown", canvasKeys);
    const grip = gripOf(canvasElement);
    const at = grip.getBoundingClientRect();
    const [x, y] = [at.left + at.width / 2, at.top + at.height / 2];
    await userEvent.pointer([{ keys: "[MouseLeft>]", target: grip, coords: { clientX: x, clientY: y } }, { target: grip, coords: { clientX: x, clientY: 40 } }]);
    await expect(wrapOf(canvasElement)).toHaveAttribute("data-dragging");
    inner.querySelector("p")!.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
    await userEvent.pointer({ keys: "[/MouseLeft]" });
    await expect(canvasKeys).not.toHaveBeenCalled();
    await expectAt(canvasElement, "bottom", "centre");
    await expect(localStorage.getItem("editor-bar-spot")).toBeNull();
  },
};

// Criterion 7: the grip is the first Tab stop; arrows move a spot at a time and the spot is said once; at an edge, nothing.
export const KeyboardSpots: Story = {
  args: { status: "unpublished", canUndo: true },
  play: async ({ canvasElement, userEvent, args }) => {
    const grip = gripOf(canvasElement);
    const said = () => canvasElement.querySelector("[aria-live=polite]")!.textContent;
    await userEvent.tab();
    await expect(grip).toHaveFocus();
    await userEvent.keyboard("{ArrowDown}");
    await expect(said()).toBe("");
    await userEvent.keyboard("{ArrowUp}");
    await expectAt(canvasElement, "top", "centre");
    await expect(said()).toBe("Bar moved to top centre");
    await expect(grip).toHaveFocus();
    await userEvent.keyboard("{ArrowRight}");
    if (WIDE()) {
      await expectAt(canvasElement, "top", "right");
      await expect(said()).toBe("Bar moved to top right");
      await userEvent.keyboard("{ArrowRight}");
      await expectAt(canvasElement, "top", "right");
    } else await expectAt(canvasElement, "top", "centre");
    await expect(localStorage.getItem("editor-bar-spot")).toBe(WIDE() ? "top right" : "top centre");
    // Esc on the grip, with no drag, keeps the Esc contract: page mode leaves.
    await userEvent.keyboard("{Escape}");
    await expect(args.onExit).toHaveBeenCalledTimes(1);
  },
};

// Criterion 9: a layer that hangs from the bar stays inside the window and lines up with the bar's edge at its spot.
const expectLayer = async (root: HTMLElement, layer: Element, row: "top" | "bottom", column: "left" | "centre" | "right") => {
  const bar = (await settled(root)) && root.querySelector(".editor-bar")!.getBoundingClientRect();
  const at = layer.getBoundingClientRect();
  if (row === "bottom") await expect(Math.round(bar.top - at.bottom)).toBe(8);
  else await expect(Math.round(at.top - bar.bottom)).toBe(8);
  await expect(at.left).toBeGreaterThanOrEqual(0);
  await expect(at.right).toBeLessThanOrEqual(document.documentElement.clientWidth);
  await expect(at.top).toBeGreaterThanOrEqual(0);
  if (WIDE() && column === "left") await expect(Math.round(at.left)).toBe(Math.round(bar.left));
  if (WIDE() && column === "right") await expect(Math.round(at.right)).toBe(Math.round(bar.right));
};

export const PageMenuAtBottom: Story = {
  args: { status: "unpublished", canUndo: true },
  render: (args) => <WithMenu {...args} />,
  play: async ({ canvas, canvasElement }) => {
    await expectLayer(canvasElement, canvas.getByRole("menu", { name: "Page menu" }), "bottom", "centre");
  },
};

export const PageMenuAtTopLeft: Story = {
  ...PageMenuAtBottom,
  beforeEach: keep("top left"),
  play: async ({ canvas, canvasElement }) => {
    await expectLayer(canvasElement, canvas.getByRole("menu", { name: "Page menu" }), "top", "left");
  },
};

// The settings popover at the bottom right: above the bar, its right edge on the bar's, inside the window.
export const PopoverAtBottomRight: Story = {
  args: { mode: "block", settingsOpen: true },
  beforeEach: keep("bottom right"),
  render: (args) => (
    <FloatingBar {...args}>
      <SettingsPopover title="Video block · Settings" onClose={() => {}}>
        <label>
          Video URL
          <input defaultValue="https://vimeo.com/76979871" />
        </label>
        <label>
          <input type="checkbox" defaultChecked />
          Loop
        </label>
      </SettingsPopover>
    </FloatingBar>
  ),
  play: async ({ canvas, canvasElement }) => {
    await expectLayer(canvasElement, canvas.getByRole("dialog"), "bottom", "right");
  },
};

// Criterion 10: text mode at the top left grows from the left edge; the bar's left edge stays put while its width pours.
export const TextModeTopLeft: Story = {
  args: { mode: "page", marks: ALL_MARKS },
  beforeEach: keep("top left"),
  render: (args) => <Stateful {...args} />,
  play: async ({ canvas, canvasElement, userEvent }) => {
    const left = (await settled(canvasElement)).left;
    await userEvent.click(canvas.getByRole("button", { name: "Text mode" }));
    await waitFor(() => expect(canvas.getByRole("button", { name: "Done" })).toBeVisible());
    await new Promise((done) => setTimeout(done, 100));
    await expect(Math.round(wrapOf(canvasElement).getBoundingClientRect().left)).toBe(Math.round(left));
    await expectAt(canvasElement, "top", "left");
  },
};

// Criterion 12: an arrow move glides over the pour, or jumps under reduced motion.
export const GlideOrJump: Story = {
  play: async ({ canvasElement, userEvent }) => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    await expect(getComputedStyle(wrapOf(canvasElement)).transitionDuration).toBe(reduced ? "0s" : "0.32s");
    gripOf(canvasElement).focus();
    await userEvent.keyboard("{ArrowUp}");
    await expectAt(canvasElement, "top", "centre");
  },
};

// Criterion 13: a resize keeps the spot, because the stylesheet places the bar from the window's edges.
export const ResizeKeepsSpot: Story = {
  beforeEach: keep("bottom right"),
  play: async ({ canvasElement }) => {
    await expectAt(canvasElement, "bottom", "right");
    window.dispatchEvent(new Event("resize"));
    await expectAt(canvasElement, "bottom", "right");
  },
};
