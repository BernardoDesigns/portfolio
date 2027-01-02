import { useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import type { Decorator, Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, fn, waitFor, within } from "storybook/test";
import { CaseStudyHeader } from "@/components/blocks/CaseStudyHeader";
import { Image as ImageBlock } from "@/components/blocks/Image";
import { SectionHeading } from "@/components/blocks/SectionHeading";
import type { BarAction, Mark, SaveStatus } from "@/components/editor/types";
import { EmojiPicker } from "@/components/editor/EmojiPicker";
import type { EmojiGroup } from "@/components/editor/emoji";
import { PageMenu } from "@/components/editor/PageMenu";
import { PointerMenu, StatusChip, type Box, type ElementMode } from "@/components/editor/PointerMenu";
import { SettingsPopover } from "@/components/editor/SettingsPopover";
import { PageTools, Pill, PublishTool } from "@/components/editor/tools";
import { renderRichText } from "@/lib/puck/rich-text";
import { sampleHeader, sampleImage, sampleSectionHeading } from "./fixtures";
import { caseStudyFrame } from "./frame";
import { expectFocusUnderscore, tokenColor } from "./focus-ring";
import { loadAllImages } from "./measure";

// Pointer menu, part 1 (docs/specs/pointer-menu.md): the tools under the selected element and the status chip. The stand-in
// below does the cms window's wiring: it measures the element and sends its box, folds on an outside press, and keeps the edits.
const ALL_MARKS: Mark[] = ["h2", "h3", "bold", "italic", "underline", "link", "list", "quote", "clear"];
// What each mode measures: for text the title or paragraph inside its target, for an image or a block the whole block, with
// its caption, so the menu never covers it.
const PART: Partial<Record<ElementMode, string>> = { text: "h1, p" };
const measured = (picked: HTMLElement, mode: ElementMode) =>
  (PART[mode] && picked.querySelector<HTMLElement>(PART[mode])) || picked;

type Layer = "settings" | "link" | "emoji";
// The emoji layer's list, cut to what the stories show: the real one has nine groups and some 1,900 (lib/emoji/set.json).
const EMOJI: EmojiGroup[] = [
  { name: "Smileys and feelings", emoji: [["😀", "grinning face", "cheerful happy"], ["😉", "winking face", "flirt wink"], ["🤔", "thinking face", "hmm think"], ["😎", "smiling face with sunglasses", "cool"], ["🥲", "smiling face with tear", "proud relieved"], ["😅", "grinning face with sweat", "nervous"], ["🙂", "slightly smiling face", "happy"], ["😄", "grinning face with smiling eyes", "laugh"], ["🫠", "melting face", "disappear dissolve"]] },
  { name: "Travel and places", emoji: [["🚀", "rocket", "launch space travel"], ["🪨", "rock", "boulder stone"], ["🧭", "compass", "direction navigation"]] },
  { name: "Symbols", emoji: [["✅", "check mark button", "done"], ["✔️", "check mark", "done"], ["⚠️", "warning", "caution"]] },
];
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
  without?: BarAction[];
  // Marks that start on.
  on?: Mark[];
  // An element that keeps its place (the case study cover).
  fixed?: boolean;
  // Trouble's line, as lib/puck's messages layer hands it in: an alert with the reason and the fix.
  trouble?: boolean;
  // The emoji layer's list (null: still loading, "failed": it didn't load) and the ones used lately.
  emojiList?: EmojiGroup[] | null | "failed";
  lately?: string[];
};

const boxOf = (element: Element): Box => {
  const { top, left, width, height } = element.getBoundingClientRect();
  return { top, left, width, height };
};

function Demo({ layout = "page", start = null, layer: firstLayer = null, status: firstStatus = "unpublished", publishing: firstPublishing = false, canPublish = true, tools: firstTools = false, page: firstPage = false, pageSettings = false, disabled, without, on = [], fixed, trouble = false, emojiList = EMOJI, lately = [] }: DemoProps) {
  const stage = useRef<HTMLDivElement>(null);
  const [mode, setMode] = useState(start);
  const [anchor, setAnchor] = useState<Box | null>(null);
  const [layer, setLayer] = useState(firstLayer);
  const [bold, setBold] = useState(false);
  // What the emoji layer placed: the stand-in writes it after the paragraph's words.
  const [placed, setPlaced] = useState("");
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
    if (action === "bold") {
      setBold((on) => !on);
      // An edit: there is something to publish again.
      setStatus("unpublished");
    }
    if (action === "settings" || action === "link" || action === "emoji") setLayer((open) => (open === action ? null : action));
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
      }, 1200);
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
            <CaseStudyHeader title={title} client={sampleHeader.client} role={sampleHeader.role} summary={renderRichText(sampleHeader.summary)} />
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
          {(start ?? "text") === "text" && <p>The scheduler replaced three calendars and a paper list.{placed}</p>}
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
        without={without}
        fixed={fixed}
        settingsOpen={layer === "settings"}
        emojiOpen={layer === "emoji"}
      >
        {layer === "emoji" && (
          <EmojiPicker groups={emojiList} lately={lately} onPick={(char) => setPlaced((was) => was + char)} onClose={() => setLayer(null)} />
        )}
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
        {trouble && (
          <div className="editor-layer editor-surface" role="alert">
            Couldn&apos;t save: the connection dropped. Your edits are kept here.
          </div>
        )}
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
// The parked thing: the page tools while they are up, else the dot.
const chipOf = (root: HTMLElement) =>
  root.querySelector<HTMLElement>(".editor-chip-wrap[data-open] > .editor-bar, .editor-chip-wrap:not([data-open]) > .editor-chip")!;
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
    await expect(names).toEqual(["Replace image", "Edit", "Alt text", "Move up", "Move down", "Duplicate", "Delete"]);
    await expectPlaced(canvasElement, "image", "under");
  },
};

// The case study cover keeps its place: Replace image, Edit and Alt text only (docs/specs/hero-fixed.md, criterion 3).
export const CoverTools: Story = {
  args: { layout: "high", start: "image", fixed: true },
  play: async ({ canvas, canvasElement }) => {
    await expect(canvas.getByRole("group", { name: "Image tools" })).toBeVisible();
    const names = within(menuOf(canvasElement)).getAllByRole("button").map((button) => button.getAttribute("aria-label") ?? button.textContent);
    await expect(names).toEqual(["Replace image", "Edit", "Alt text"]);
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
    await expect(canvasElement.querySelectorAll("[aria-live=polite]")[1]).not.toHaveTextContent("Page tools");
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
    await expect(canvasElement.querySelectorAll("[aria-live=polite]")[1]).not.toHaveTextContent("Page tools");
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
    // The standalone field wears the kit's field look: a line, with no box and no corners.
    const input = canvasElement.querySelector<HTMLElement>("input.editor-input")!;
    await expect([getComputedStyle(input).borderTopLeftRadius, getComputedStyle(input).borderWidth]).toEqual(["0px", "0px 0px 1px"]);
    await expect(parseFloat(getComputedStyle(input).minHeight)).toBeGreaterThanOrEqual(44);
  },
};

// The emoji layer (docs/specs/emoji-picker.md): the face after Link opens it in the link layer's place, search has focus,
// a press places one and the layer stays, and Esc closes it.
export const EmojiLayerUnderMenu: Story = {
  args: { layout: "high", start: "text", layer: "emoji", lately: ["✅", "🚀"] },
  play: async ({ canvas, canvasElement, userEvent }) => {
    if (!WIDE()) return;
    const face = canvas.getByRole("button", { name: "Emoji" });
    await expect(face).toHaveAttribute("aria-expanded", "true");
    await expect(face).toHaveAttribute("aria-haspopup", "dialog");
    const layer = canvas.getByRole("dialog", { name: "Emoji" });
    const search = within(layer).getByRole("textbox", { name: "Search emoji" });
    await waitFor(() => expect(search).toHaveFocus());
    await waitFor(() => {
      const [menu, box] = [rect(menuOf(canvasElement)), rect(layer)];
      expect(Math.abs(box.left - menu.left)).toBeLessThanOrEqual(1);
      expect(Math.abs(box.top - (menu.bottom + 8))).toBeLessThanOrEqual(1);
    });
    // Lately first, then the groups by name.
    await expect(within(layer).getAllByRole("heading").map((one) => one.textContent)).toEqual(["Lately", "Smileys and feelings", "Travel and places", "Symbols"]);
    // Search: names before tags, no group names. "rock" finds the rocket and the rock.
    await userEvent.type(search, "rock");
    await expect(within(layer).queryAllByRole("heading")).toHaveLength(0);
    await expect(within(layer).getAllByRole("button").map((one) => one.getAttribute("aria-label"))).toEqual(["rocket", "rock"]);
    // Down, then Return: it is placed, the layer stays, and focus is still on the cell for the next one.
    await userEvent.keyboard("{ArrowDown}{Enter}{ArrowRight}{Enter}");
    await expect(canvasElement.querySelector("[data-pick=text] p")).toHaveTextContent("paper list.🚀🪨");
    await expect(layer).toBeVisible();
    // A press on a cell leaves focus where it was.
    await userEvent.click(within(layer).getByRole("button", { name: "rocket" }));
    await expect(within(layer).getByRole("button", { name: "rock" })).toHaveFocus();
    // Up from the top row is the field again. Nothing found says so.
    await userEvent.keyboard("{ArrowUp}");
    await expect(search).toHaveFocus();
    await userEvent.type(search, "zz");
    await expect(within(layer).getByRole("status")).toHaveTextContent("No emoji by that name.");
    // Esc closes the layer and nothing else: the menu stays.
    await userEvent.keyboard("{Escape}");
    await expect(canvas.queryByRole("dialog", { name: "Emoji" })).toBeNull();
    await expect(canvas.getByRole("group", { name: "Text tools" })).toBeVisible();
    await expect(face).toHaveAttribute("aria-expanded", "false");
  },
};

export const EmojiLayerLoading: Story = { args: { layout: "high", start: "text", layer: "emoji", emojiList: null } };
export const EmojiLayerFailed: Story = { args: { layout: "high", start: "text", layer: "emoji", emojiList: "failed" } };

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

// A menu control with focus has the underscore it has under the pointer, and no ring.
export const MenuFocus: Story = {
  args: { layout: "high", start: "text" },
  play: async ({ canvas, userEvent }) => {
    const h2 = canvas.getByRole("button", { name: "H2" });
    for (let i = 0; i < 6 && document.activeElement !== h2; i++) await userEvent.tab();
    await expectFocusUnderscore(h2);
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

// Parked 16px from the bottom right, never moving: the page tools while there is something to say, else the 44px dot.
async function expectParked(canvasElement: HTMLElement) {
  const parked = rect(chipOf(canvasElement));
  await expect(Math.abs(window.innerWidth - parked.right - 16)).toBeLessThanOrEqual(1);
  await expect(Math.abs(window.innerHeight - parked.bottom - 16)).toBeLessThanOrEqual(1);
  window.scrollTo(0, 50);
  await expect(rect(chipOf(canvasElement)).top).toBe(parked.top);
}

const publishOf = (root: HTMLElement) => root.querySelector<HTMLElement>(".editor-pinned .editor-btn")!;

const onRetry = fn();

// The page tools with the one button held in a state, where the chip would move on.
function PublishState({ inline = false, ...state }: Partial<Parameters<typeof PublishTool>[0]> & { inline?: boolean }) {
  return (
    <div className="editor-chip-wrap" data-open="" style={inline ? { position: "static" } : undefined}>
      <Pill label="Page tools" margin={16} end={<PublishTool status="unpublished" onAction={() => {}} {...state} />}>
        <PageTools onAction={() => {}} canUndo />
      </Pill>
    </div>
  );
}

// Criterion: with something to publish the bar is up on its own, Publish pink, and no second pill beside it.
export const ChipUnpublished: Story = {
  args: { layout: "low", status: "unpublished", tools: true },
  play: async ({ canvas, canvasElement }) => {
    await expectParked(canvasElement);
    await expect(canvas.getByRole("group", { name: "Page tools" })).toBeVisible();
    await expect(canvas.getByRole("button", { name: "Publish" })).not.toHaveAttribute("aria-disabled", "true");
    await expect(canvasElement.querySelector(".editor-chip")).not.toBeVisible();
    await expect(canvasElement.querySelector(".editor-chip-words")).toHaveTextContent("Unpublished changes");
  },
};

export const ChipSaved: Story = {
  args: { layout: "low", status: "saved", tools: true },
  play: async ({ canvas, canvasElement }) => {
    await expectParked(canvasElement);
    await expect(canvas.getByRole("button", { name: "Publish" })).toBeVisible();
  },
};

// Saving: at once, behind the 2px ring, an outline with its word at full strength.
export const ChipSaving: Story = {
  args: { layout: "low", status: "saving", tools: true },
  play: async ({ canvas, canvasElement }) => {
    await expect(canvas.getByRole("button", { name: "Saving" })).toBeVisible();
    await expect(getComputedStyle(publishOf(canvasElement)).color).toBe(tokenColor("--ground"));
    const ring = publishOf(canvasElement).querySelector<HTMLElement>('.editor-dot[data-shape="ring"]')!;
    const style = getComputedStyle(ring);
    await expect([style.borderTopWidth, style.borderTopStyle]).toEqual(["2px", "solid"]);
    await expect(style.animationName).toBe("none");
  },
};

// Publishing: the dashed ring sits in front of the word and turns.
export const ChipPublishing: Story = {
  args: { layout: "low", status: "unpublished", publishing: true, tools: true },
  play: async ({ canvas, canvasElement }) => {
    await expectParked(canvasElement);
    const publish = canvas.getByRole("button", { name: "Publishing" });
    await expect(publish).toHaveAttribute("aria-disabled", "true");
    const ring = publish.querySelector<HTMLElement>('.editor-dot[data-shape="dashed"]')!;
    const style = getComputedStyle(ring);
    await expect([style.borderTopWidth, style.borderTopStyle]).toEqual(["2px", "dashed"]);
    await expect(style.animationName).toBe(matchMedia("(prefers-reduced-motion: reduce)").matches ? "none" : "editor-spin");
  },
};

// Published: the check, for 1.5s. The story plays the end of a publish and stops there to be shot: its page never folds.
export const ChipPublished: Story = {
  render: () => <PublishState done />,
  play: async ({ canvas }) => {
    const done = canvas.getByRole("button", { name: "Published" });
    await expect(done).toHaveAttribute("aria-disabled", "true");
    await expect(done.querySelector("svg")).not.toBeNull();
  },
};

// A publish that failed: pink again, behind the warning triangle, and a press asks for the publish again.
export const ChipRetryPublish: Story = {
  render: () => <PublishState failed="publish" onRetry={onRetry} />,
  play: async ({ canvas, userEvent }) => {
    const retry = canvas.getByRole("button", { name: "Retry publish" });
    await expect(getComputedStyle(retry).backgroundColor).toBe(tokenColor("--color-signal"));
    await userEvent.click(retry);
    await expect(onRetry).toHaveBeenLastCalledWith("publish");
    retry.blur();
  },
};

// A save that failed: the outline, behind the same triangle, and a press asks for the save again.
export const ChipRetrySave: Story = {
  render: () => <PublishState failed="save" onRetry={onRetry} />,
  play: async ({ canvas, userEvent }) => {
    const retry = canvas.getByRole("button", { name: "Not saved · Retry" });
    await expect(getComputedStyle(retry).backgroundColor).not.toBe(tokenColor("--color-signal"));
    await userEvent.click(retry);
    await expect(onRetry).toHaveBeenLastCalledWith("save");
    retry.blur();
  },
};

// Every state of the one button, in the order a page meets them.
export const PublishStates: Story = {
  render: () => (
    <div style={{ display: "grid", justifyItems: "end", gap: 24, padding: 24 }}>
      {[{}, { saving: true }, { publishing: true }, { done: true }, { failed: "publish" as const }, { failed: "save" as const }].map((state, i) => (
        <PublishState key={i} inline onRetry={onRetry} {...state} />
      ))}
    </div>
  ),
  play: async ({ canvasElement }) => {
    const words = [...canvasElement.querySelectorAll(".editor-pinned .editor-btn")].map((b) => b.textContent);
    await expect(words).toEqual(["Publish", "Saving", "Publishing", "Published", "Retry publish", "Not saved · Retry"]);
  },
};

// Not saved: the retry in Publish's place, and the reason as the bar's own line above its tools.
export const ChipNotSaved: Story = {
  args: { layout: "low", status: "error", trouble: true },
  play: async ({ canvas, canvasElement }) => {
    await expectParked(canvasElement);
    await expect(canvas.getByRole("button", { name: "Not saved · Retry" }).querySelector("svg")).not.toBeNull();
    const [line, bar] = [canvas.getByRole("alert"), canvas.getByRole("group", { name: "Page tools" })];
    await waitFor(() => {
      expect(Math.abs(rect(line).bottom - rect(bar).top)).toBeLessThanOrEqual(1);
      expect(Math.abs(rect(line).width - rect(bar).width)).toBeLessThanOrEqual(1);
    });
  },
};

// Changes to publish: the bar stays folded, and its dot is Marking pink with a 1px ring, as Publish is pink inside it.
export const ChipChanges: Story = {
  args: { layout: "low", start: null },
  play: async ({ canvas, canvasElement, userEvent }) => {
    await expect(canvas.queryByRole("group", { name: "Page tools" })).toBeNull();
    const style = getComputedStyle(canvasElement.querySelector(".editor-chip .editor-dot")!);
    await expect(style.backgroundColor).toBe(tokenColor("--color-signal"));
    await expect([style.borderTopWidth, style.borderTopColor]).toEqual(["1px", tokenColor("--ground")]);
    await userEvent.click(canvas.getByRole("button", { name: "Unpublished changes" }));
    await expect(getComputedStyle(canvas.getByRole("button", { name: "Publish" })).backgroundColor).toBe(tokenColor("--color-signal"));
    await userEvent.click(canvasElement);
    await waitFor(() => expect(canvas.queryByRole("group", { name: "Page tools" })).toBeNull());
  },
};

// Saving, folded: a ring in the pill's type color.
export const ChipSavingDot: Story = {
  args: { layout: "low", start: null, status: "saving" },
  play: async ({ canvasElement }) => {
    const style = getComputedStyle(canvasElement.querySelector(".editor-chip .editor-dot")!);
    await expect([style.borderTopWidth, style.borderTopColor]).toEqual(["2px", tokenColor("--ground")]);
  },
};

// Publishing, folded: a dashed ring in the pill's type color.
export const ChipPublishingDot: Story = {
  args: { layout: "low", start: null, publishing: true },
  play: async ({ canvasElement }) => {
    const style = getComputedStyle(canvasElement.querySelector(".editor-chip .editor-dot")!);
    await expect([style.borderTopStyle, style.borderTopColor]).toEqual(["dashed", tokenColor("--ground")]);
  },
};

// The page menu goes with the bar: published with the menu open, the bar folds to the dot and the menu with it.
export const MenuFoldsWithBar: Story = {
  args: { layout: "high", start: null, tools: true, page: true },
  play: async ({ canvas, userEvent }) => {
    await expect(canvas.getByRole("menu", { name: "Page menu" })).toBeVisible();
    await userEvent.click(canvas.getByRole("button", { name: "Publish" }));
    await waitFor(() => expect(canvas.queryByRole("group", { name: "Page tools" })).toBeNull(), { timeout: 5000 });
    await waitFor(() => expect(canvas.queryByRole("menu")).toBeNull());
    await expect(canvas.getByRole("button", { name: "Live" })).toBeVisible();
  },
};

// Live, nothing to publish: the dot in the pill's type color, named by its words.
export const ChipLive: Story = {
  args: { layout: "low", status: "live" },
  play: async ({ canvas, canvasElement }) => {
    await expectParked(canvasElement);
    await expect(canvas.queryByRole("group", { name: "Page tools" })).toBeNull();
    const dot = canvas.getByRole("button", { name: "Live" });
    await expect([rect(dot).width, rect(dot).height]).toEqual([44, 44]);
    const style = getComputedStyle(canvasElement.querySelector(".editor-chip .editor-dot")!);
    await expect(style.backgroundColor).toBe(tokenColor("--ground"));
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

// Publishing: Publish is disabled, no fill and no pink.
export const PublishPublishing: Story = {
  args: { layout: "high", tools: true, publishing: true },
  play: async ({ canvas }) => {
    const publish = canvas.getByRole("button", { name: "Publishing" });
    await expect(publish).toHaveAttribute("aria-disabled", "true");
    await expect(getComputedStyle(publish).backgroundColor).not.toBe(tokenColor("--color-signal"));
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

// The publish, start to fold: Publish, Publishing behind the turning ring, Published for 1.5s, then the dot. An edit (Bold
// on the title) turns the dot pink, and pink Publish is behind it. Replay presses through it again.
export const PublishToFold: Story = {
  args: { layout: "high", start: null, tools: true },
  play: async ({ canvas, canvasElement, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Publish" }));
    await expect(canvas.getByRole("button", { name: "Publishing" })).toBeVisible();
    await waitFor(() => expect(canvas.getByRole("button", { name: "Published" })).toBeVisible(), { timeout: 3000 });
    await waitFor(() => expect(canvas.queryByRole("group", { name: "Page tools" })).toBeNull(), { timeout: 3000 });
    await expect(canvas.getByRole("button", { name: "Live" })).toBeVisible();
    await userEvent.click(canvasElement.querySelector<HTMLElement>('[data-pick="text"]')!);
    await userEvent.click(canvas.getByRole("button", { name: "Bold" }));
    await userEvent.click(canvas.getByRole("button", { name: "Unpublished changes" }));
    await waitFor(() => expect(canvas.getByRole("button", { name: "Publish" })).not.toHaveAttribute("aria-disabled", "true"));
  },
};

// Criterion 7: one parked thing, and at scroll top it never covers the case study title.
export const ChipOverTitle: Story = {
  decorators: [caseStudyFrame],
  args: { layout: "page" },
  play: async ({ canvas, canvasElement }) => {
    await loadAllImages(canvasElement);
    await expect(canvasElement.querySelectorAll(".editor-chip-wrap")).toHaveLength(1);
    await expect(overlap(rect(chipOf(canvasElement)), rect(canvas.getByRole("heading", { level: 1 })))).toBe(false);
  },
};

// Folded on a live page, a press on the dot opens the page tools in its place, named "Page tools", focus in the bar, and
// every control named as before. Esc folds them back with focus on the dot; an outside press does too.
export const PageToolsFlow: Story = {
  args: { layout: "high", start: null, status: "live" },
  play: async ({ canvas, canvasElement, userEvent }) => {
    const dot = canvas.getByRole("button", { name: "Live" });
    await expect(dot).toHaveAttribute("aria-expanded", "false");
    await userEvent.click(dot);
    const tools = canvas.getByRole("group", { name: "Page tools" });
    await expect(tools).toBeVisible();
    await expect(tools.contains(document.activeElement)).toBe(true);
    await expect(canvasElement.querySelectorAll("[aria-live=polite]")[1]).toHaveTextContent("Page tools");
    // The controls, without the chevron (a button only where the strip has more) and, off a computer, without the previews.
    const names = [...tools.querySelectorAll<HTMLElement>("button:not(.editor-more)")].filter((b) => b.getClientRects().length).map((b) => b.getAttribute("aria-label") ?? b.textContent);
    await expect(names).toEqual([...(matchMedia("(max-width: 767px), (hover: none), (pointer: coarse)").matches ? [] : ["Phone preview", "Tablet preview", "Desktop preview"]), "Undo", "Redo", "Page", "Publish"]);
    await waitFor(() => {
      expect(Math.abs(window.innerHeight - rect(tools).bottom - 16)).toBeLessThanOrEqual(1);
      expect(rect(tools).left).toBeGreaterThanOrEqual(16 - 1);
      expect(rect(tools).right).toBeLessThanOrEqual(window.innerWidth - 16 + 1);
    });
    canvas.getByRole("button", { name: "Undo" }).focus();
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(canvas.queryByRole("group", { name: "Page tools" })).toBeNull());
    await expect(dot).toHaveFocus();
    await userEvent.click(dot);
    await userEvent.click(canvasElement);
    await waitFor(() => expect(canvas.queryByRole("group", { name: "Page tools" })).toBeNull());
  },
};

// Criteria 9 and 11: Exit edit mode stays in the Page menu, which hangs above the page tools. Esc closes it alone.
export const PageMenuOpen: Story = {
  args: { layout: "high", start: null, tools: true, page: true },
  play: async ({ canvas }) => {
    const menu = canvas.getByRole("menu", { name: "Page menu" });
    await expect(canvas.getByRole("menuitem", { name: /Exit edit mode/ })).toBeVisible();
    await waitFor(() => expect(rect(menu).bottom).toBeLessThanOrEqual(rect(canvas.getByRole("group", { name: "Page tools" })).top - 8 + 1));
  },
};

// The study's Settings above the page tools never pass the window top (8px clear), and scroll inside themselves when the
// window is short, so Hover line, the last field, can be reached. Run it in a 1280x420 window to see the scroll.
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

// Criterion 10: under 768 the page tools span the window less the margin and scroll as the strip did.
export const PhoneWidth: Story = {
  args: { layout: "high", status: "error" },
  play: async ({ canvas, canvasElement }) => {
    const tools = canvas.getByRole("group", { name: "Page tools" });
    await waitFor(() => {
      expect(rect(tools).right).toBeLessThanOrEqual(window.innerWidth - 16 + 1);
      expect(rect(tools).left).toBeGreaterThanOrEqual(16 - 1);
    });
    if (WIDE()) return;
    await waitFor(() => expect(Math.abs(rect(tools).width - (window.innerWidth - 32))).toBeLessThanOrEqual(1));
    await expect(getComputedStyle(canvasElement.querySelector(".editor-scroll")!).scrollSnapType).toContain("mandatory");
  },
};

export const ChipHover: Story = {
  args: { layout: "high", status: "live" },
  parameters: { harness: { hover: ".editor-chip .editor-btn" } },
};

export const ChipFocus: Story = {
  args: { layout: "high", status: "live" },
  play: async ({ canvas, userEvent }) => {
    const dot = canvas.getByRole("button", { name: "Live" });
    // The dot is the last Tab stop of the edit chrome.
    for (let i = 0; i < 4 && document.activeElement !== dot; i++) await userEvent.tab();
    await expectFocusUnderscore(dot);
  },
};

// Criterion 15: under reduced motion the menu appears in place and folds with no movement, and the publishing ring holds
// still. The harness cannot switch the preference, so this reads the stylesheet's own reduce rules.
export const ReducedMotion: Story = {
  args: { layout: "high", start: "text", on: ["bold"] },
  play: async ({ canvasElement }) => {
    const reduce = [...document.styleSheets]
      .flatMap((sheet) => [...sheet.cssRules])
      .filter((rule): rule is CSSMediaRule => rule instanceof CSSMediaRule && rule.conditionText.includes("prefers-reduced-motion: reduce"))
      .flatMap((rule) => [...rule.cssRules].map((inner) => inner.cssText));
    await expect(reduce.some((text) => /\.editor-pointer/.test(text) && /transition: none/.test(text))).toBe(true);
    await expect(reduce.some((text) => /\.editor-state \.editor-dot/.test(text) && /animation[^;]*\bnone\b/.test(text))).toBe(true);
    await expect(canvasElement.querySelector(".editor-pointer")).not.toBeNull();
  },
};

// The core task, pressed through on the stand-in wiring: the title bold, then publish. The page folds to the Live dot.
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
    await waitFor(() => expect(canvas.getByRole("button", { name: "Live" })).toBeVisible(), { timeout: 5000 });
  },
};

// Text that is no block (the case study header's summary): the marks only. Duplicate and Delete have nothing to act
// on there, so neither shows, and Clear ends the strip with no divider after it.
export const TextOutsideABlock: Story = {
  args: { layout: "high", start: "text", without: ["duplicate", "delete"] },
  play: async ({ canvas }) => {
    const tools = await canvas.findByRole("group", { name: "Text tools" });
    for (const name of ["Duplicate", "Delete"]) await expect(within(tools).queryByRole("button", { name })).toBeNull();
    // The strip's own tools, not the arrow that turns it.
    const all = within(tools).getAllByRole("button").filter((button) => !button.matches(".editor-more"));
    await expect(all[all.length - 1]).toHaveAccessibleName("Clear");
  },
};

// A block with nothing to set (a section heading): no Settings at all, and no divider left hanging. The menu opens on the arrows.
export const BlockWithoutSettings: Story = {
  args: { layout: "high", start: "block", without: ["settings"] },
  play: async ({ canvas, canvasElement }) => {
    const tools = await canvas.findByRole("group", { name: "Block tools" });
    await expect(within(tools).queryByRole("button", { name: "Settings" })).toBeNull();
    await expect(within(tools).getAllByRole("button")[0]).toHaveAccessibleName("Move up");
    await expect(canvasElement.querySelectorAll(".editor-pointer .editor-group")).toHaveLength(1);
  },
};
