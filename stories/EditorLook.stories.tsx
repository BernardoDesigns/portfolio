import type { ReactNode } from "react";
import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, fn, waitFor } from "storybook/test";
import { BlockPicker } from "@/components/editor/BlockPicker";
import { PageMenu } from "@/components/editor/PageMenu";
import { StatusChip, type ElementMode } from "@/components/editor/PointerMenu";
import { SettingsPopover } from "@/components/editor/SettingsPopover";
import { SignInDialog } from "@/components/editor/SignInDialog";
import type { BarAction, Device, Mark, SaveStatus } from "@/components/editor/types";
import { blockTypes } from "./fixtures";
import { expectFocusLine, expectFocusPill, expectFocusUnderscore, tokenColor } from "./focus-ring";
import { Seam } from "./seam";
import { Selected } from "./selected";

// The editor look: 2px corners, the pill, controls with no boxes, a filled selected. Shot in light and dark; the widths
// (375, 768, 1280) come from the harness.
const ALL_MARKS: Mark[] = ["h2", "h3", "bold", "italic", "underline", "link", "list", "quote", "clear"];

const onAction = fn();
const onOutside = fn();

type LookProps = {
  // "page" is the page tools open above the status chip; the others are the pointer menu under a selected block.
  mode: "page" | ElementMode;
  marks?: Mark[];
  activeMarks?: Mark[];
  disabled?: BarAction[];
  canMoveUp?: boolean;
  device?: Device;
  canUndo?: boolean;
  status?: SaveStatus;
  settingsOpen?: boolean;
  // A layer that hangs from the menu or above the chip.
  children?: ReactNode;
};

// The pill as /edit hangs it.
function Look({ mode, status = "saved", device, canUndo, children, ...tools }: LookProps) {
  return mode === "page" ? (
    <StatusChip status={status} device={device} canUndo={canUndo} toolsOpen onAction={onAction}>
      {children}
    </StatusChip>
  ) : (
    <Selected mode={mode} onOutside={onOutside} onAction={onAction} {...tools}>
      {children}
    </Selected>
  );
}

const meta = {
  title: "Editor/EditorLook",
  component: Look,
  parameters: { layout: "fullscreen" },
  args: { mode: "page" },
} satisfies Meta<typeof Look>;

export default meta;
type Story = StoryObj<typeof meta>;

const radii = (element: Element) => {
  const style = getComputedStyle(element);
  return [style.borderTopLeftRadius, style.borderBottomLeftRadius, style.borderTopRightRadius, style.borderBottomRightRadius].map(parseFloat);
};

// An action's pill: fully round, outlined in the surface's type color, and 4px in from the top and bottom of the bar it is in.
function expectInnerPill(action: Element, bar?: Element) {
  const [box, style] = [action.getBoundingClientRect(), getComputedStyle(action)];
  for (const r of radii(action)) expect(r).toBeGreaterThanOrEqual(box.height / 2);
  expect([style.borderTopWidth, style.borderTopStyle, style.opacity]).toEqual(["1px", "solid", "1"]);
  expect(style.borderTopColor).toBe(tokenColor(action.closest(".editor-surface") ? "--ground" : "--fg"));
  if (!bar) return;
  const outer = bar.getBoundingClientRect();
  expect(box.top - outer.top).toBeCloseTo(4, 0);
  expect(outer.bottom - box.bottom).toBeCloseTo(4, 0);
}

// No control's box shows past the pill: the pill clips to its curve, the control at each end takes it on its outer side, and
// every inner control keeps the 2px corner. The pinned actions are pills of their own, 4px in from the bar's edge. With no
// pinned end the last control takes the curve when the strip has nothing more to show.
async function expectInsidePill(canvasElement: HTMLElement) {
  const bar = canvasElement.querySelector<HTMLElement>(".editor-bar")!;
  await waitFor(() => expect(bar.dataset.more).toBeTruthy());
  await expect(getComputedStyle(bar).overflow).toBe("hidden");
  const [barTop] = radii(bar);
  await expect(barTop).toBeGreaterThanOrEqual(22);
  await expect(radii(canvasElement.querySelector(".editor-pointer, .editor-chip-wrap")!)).toEqual([0, 0, 0, 0]);
  // Only what is drawn: on a phone the previews are left out.
  const drawn = [...canvasElement.querySelectorAll(".editor-track .editor-btn")].filter((control) => control.getClientRects().length);
  const first = drawn[0];
  const actions = [...canvasElement.querySelectorAll(".editor-pinned > .editor-btn")];
  const last = !actions.length && bar.dataset.more === "none" ? drawn[drawn.length - 1] : undefined;
  for (const action of actions) expectInnerPill(action, bar);
  if (actions.length) await waitFor(() => expect(bar.getBoundingClientRect().right - actions[actions.length - 1].getBoundingClientRect().right).toBeCloseTo(4, 0));
  // Behind the parked edit dot (the pointer menu, for a hovering, fine pointer) the first control is an inner one.
  const head = bar.querySelector(".editor-lead");
  const led = !!head && head.getClientRects().length > 0;
  if (!led) await expect(radii(first).slice(0, 2).every((r) => r >= 22)).toBe(true);
  if (last) await expect(radii(last).slice(2).every((r) => r >= 22)).toBe(true);
  for (const control of drawn) {
    const [tl, bl, tr, br] = radii(control);
    if (control !== first || led) expect([tl, bl], control.textContent ?? "").toEqual([2, 2]);
    if (control !== last) expect([tr, br], control.textContent ?? "").toEqual([2, 2]);
  }
}

// Every selected toggle says so in aria-pressed and by weight, never a fill: an icon control draws a solid glyph, a text
// control sets its label at 700 at full strength. The weight keeps the control's width.
async function expectFilledSelected(canvasElement: HTMLElement) {
  const on = [...canvasElement.querySelectorAll<HTMLElement>(".editor-bar [aria-pressed=true]")];
  await expect(on.length).toBeGreaterThan(0);
  for (const control of on) {
    const label = control.getAttribute("aria-label") ?? control.textContent ?? "";
    const svg = control.querySelector("svg");
    if (control.matches(".editor-device") && svg) {
      await expect(svg.querySelector('[fill="currentColor"]'), label).not.toBeNull();
    } else {
      const look = getComputedStyle(control);
      await expect(look.fontWeight, label).toBe("700");
      await expect(look.color, label).toBe(getComputedStyle(control.closest(".editor-bar")!).color);
      // No fill: the computed background is fully transparent (its alpha is 0).
      await expect(look.backgroundColor.endsWith(", 0)"), label).toBe(true);
      // Width: the same label at 400 is as wide, once the mono has loaded (a fallback's faux bold is wider).
      await document.fonts.ready;
      const width = control.getBoundingClientRect().width;
      control.style.fontWeight = "400";
      await expect(control.getBoundingClientRect().width, label).toBe(width);
      control.style.fontWeight = "";
    }
    // No border shows: the computed color is fully transparent (its alpha is 0).
    await expect(getComputedStyle(control).borderTopColor.endsWith(", 0)"), label).toBe(true);
  }
  // The unselected previews keep the outlined glyph.
  for (const control of canvasElement.querySelectorAll('.editor-bar .editor-device[aria-pressed=false] svg')) {
    await expect(control.querySelector('[fill="currentColor"]')).toBeNull();
  }
}

// The play holds in whichever theme the toolbar or the render harness sets, so each mode is shot in light and dark.
const look = (args: Story["args"]): Story => ({
  args,
  play: async ({ canvasElement }) => {
    await expectInsidePill(canvasElement);
    // Block and image modes hold no toggle, so no selected look to check.
    if (args?.mode === "block" || args?.mode === "image") return;
    await expectFilledSelected(canvasElement);
  },
});

const text: Story["args"] = { mode: "text", marks: ALL_MARKS, activeMarks: ["h2", "bold", "italic"] };
const image: Story["args"] = { mode: "image" };
const block: Story["args"] = { mode: "block" };
const page: Story["args"] = { mode: "page", device: "tablet", canUndo: true, status: "unpublished" };

export const PageMode: Story = look(page);
export const TextMode: Story = look(text);
export const ImageMode: Story = look(image);
export const BlockMode: Story = look(block);

// Selected under the pointer: still weight and no fill, with the 2px underscore under the label.
export const SelectedHover: Story = {
  args: text,
  parameters: { harness: { hover: '[aria-pressed="true"]' } },
  play: ({ canvasElement }) => expectFilledSelected(canvasElement),
};

// A phone-width strip scrolled along: the control scrolling out at the left stays clipped to the pill's curve.
export const StripScrolled: Story = {
  args: image,
  play: async ({ canvasElement }) => {
    const strip = canvasElement.querySelector<HTMLElement>(".editor-scroll")!;
    strip.scrollLeft = strip.scrollWidth;
    await waitFor(() => expect(canvasElement.querySelector<HTMLElement>(".editor-bar")!.dataset.more).not.toBe("right"));
    await expectInsidePill(canvasElement);
  },
};

// The strip rests by CSS snap, shows each control whole or not at all, and hints at more with a chevron cell that sits flush
// against the pinned end (when the pill has one). The scroll here stands in for a thumb; the component writes none.
async function expectWholeControls(canvasElement: HTMLElement) {
  const find = (selector: string) => canvasElement.querySelector<HTMLElement>(selector)!;
  const [strip, bar] = [".editor-scroll", ".editor-bar"].map(find);
  // The cell is a span while the strip has no more and a button once it has, so it is looked up each time.
  const cell = { querySelector: (q: string) => find(".editor-more").querySelector(q), getBoundingClientRect: () => find(".editor-more").getBoundingClientRect() };
  const pinned = canvasElement.querySelector<HTMLElement>(".editor-pinned");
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
  // The strip, the cell and the pinned end meet with no bare fill between them, and the cell holds the glyph only where it fits.
  const flush = () => {
    expect(Math.abs(strip.getBoundingClientRect().right - cell.getBoundingClientRect().left)).toBeLessThanOrEqual(1);
    if (pinned) expect(Math.abs(cell.getBoundingClientRect().right - pinned.getBoundingClientRect().left)).toBeLessThanOrEqual(1);
    if (chevron()) expect(cell.getBoundingClientRect().width).toBeGreaterThanOrEqual(24);
    else expect(cell.getBoundingClientRect().width).toBeLessThan(32);
  };
  await waitFor(() => expect(bar.dataset.more).toBeDefined());
  await waitFor(check);
  await expect(getComputedStyle(strip).scrollSnapType).toContain("mandatory");
  if (bar.dataset.more === "none") {
    await expect(chevron()).toBe(false);
    return;
  }
  await waitFor(() => expect(bar.dataset.more).toBe("right"));
  await expect(chevron()).toBe(true);
  // The cell's width follows the bar's, which settles as the mono loads, so read it again until it has.
  await waitFor(flush, { timeout: 2000 });
  strip.scrollLeft = strip.scrollWidth;
  await waitFor(() => expect(bar.dataset.more).toBe("left"), { timeout: 2000 });
  await waitFor(check);
  expect([...strip.querySelectorAll(".editor-btn")].some((c) => Math.abs(c.getBoundingClientRect().left - strip.getBoundingClientRect().left) <= 1)).toBe(true);
  await waitFor(flush, { timeout: 2000 });
  strip.scrollLeft = 0;
  await waitFor(() => expect(bar.dataset.more).toBe("right"), { timeout: 2000 });
  await waitFor(check);
  // Focus on a control that is out of view brings it in whole, by the browser's focus scroll and the snap.
  const controls = [...strip.querySelectorAll<HTMLElement>(".editor-btn")];
  const end = controls[controls.length - 1];
  end.focus();
  await waitFor(() => {
    const [box, last] = [strip.getBoundingClientRect(), end.getBoundingClientRect()];
    expect(last.left).toBeGreaterThanOrEqual(box.left - 1);
    expect(last.right).toBeLessThanOrEqual(box.right + 1);
  }, { timeout: 2000 });
  await waitFor(check);
  end.blur();
  strip.scrollLeft = 0;
  await waitFor(() => expect(bar.dataset.more).toBe("right"), { timeout: 2000 });
  await waitFor(check);
}

// The widest page tools: Not saved · Retry, every control live. Wide, each control sits whole with
// nothing to scroll; at phone width the strip scrolls, the chevron cell sits flush, and the pinned end keeps room for a control.
export const WholeControls: Story = {
  args: { mode: "page", status: "error", device: "desktop", canUndo: true },
  play: async ({ canvasElement }) => {
    await expectWholeControls(canvasElement);
    const strip = canvasElement.querySelector<HTMLElement>(".editor-scroll")!;
    await waitFor(() => expect(strip.getBoundingClientRect().width).toBeGreaterThanOrEqual(44));
    const bar = canvasElement.querySelector(".editor-bar")!.getBoundingClientRect();
    await expect(bar.right).toBeLessThanOrEqual(document.documentElement.clientWidth);
    for (const part of canvasElement.querySelectorAll(".editor-pinned .editor-btn")) {
      await expect(part.querySelector(".editor-label")!.getBoundingClientRect().right).toBeLessThanOrEqual(part.getBoundingClientRect().right);
      await expect(part.getBoundingClientRect().right).toBeLessThanOrEqual(bar.right + 1);
    }
  },
};

// The chevron is a control: where a strip hides controls past its right edge, a phone had no way to reach them. Each
// press moves the strip a strip's width and the snap rests it; pressed to the end, the last control is whole in view and
// the chevron points back, and pressed back, the first control rests at the strip's left again.
async function expectChevronTurns({ canvas, canvasElement, userEvent }: Parameters<NonNullable<Story["play"]>>[0]) {
  const bar = canvasElement.querySelector<HTMLElement>(".editor-bar")!;
  const strip = canvasElement.querySelector<HTMLElement>(".editor-scroll")!;
  await waitFor(() => expect(bar.dataset.more).toBeDefined());
  // Everything fits: the cell is blank fill and no control.
  if (bar.dataset.more === "none") return expect(canvasElement.querySelector("button.editor-more")).toBeNull();
  const press = async (name: string, until: string) => {
    for (let turns = 0; bar.dataset.more !== until; turns++) {
      await expect(turns).toBeLessThan(6);
      const from = strip.scrollLeft;
      const button = await canvas.findByRole("button", { name });
      await expect(button.getBoundingClientRect().height).toBeGreaterThanOrEqual(44);
      await expect(button.getBoundingClientRect().width).toBeGreaterThanOrEqual(24);
      const look = getComputedStyle(button);
      // No fill (its alpha is 0), no edge and no ring of its own.
      await expect(look.backgroundColor).toMatch(/, 0\)$/);
      await expect([look.borderTopWidth, look.outlineStyle]).toEqual(["0px", "none"]);
      await userEvent.click(button);
      await waitFor(() => expect(strip.scrollLeft).not.toBe(from), { timeout: 3000 });
      // The strip comes to rest, and Pill reads it again.
      await new Promise((done) => setTimeout(done, 700));
    }
  };
  await press("More tools", "left");
  const controls = [...strip.querySelectorAll<HTMLElement>(".editor-btn")].filter((control) => control.getClientRects().length);
  const [box, last] = [strip.getBoundingClientRect(), controls[controls.length - 1].getBoundingClientRect()];
  await expect(last.left).toBeGreaterThanOrEqual(box.left - 1);
  await expect(last.right).toBeLessThanOrEqual(box.right + 1);
  await press("Earlier tools", "right");
  await expect(strip.scrollLeft).toBeLessThanOrEqual(1);
}

// The widest page tools and the widest element tools, by the chevron.
export const ChevronPressed: Story = { args: { mode: "page", status: "error", device: "desktop", canUndo: true }, play: expectChevronTurns };
export const ChevronPressedImage: Story = { args: image, play: expectChevronTurns };

// Only a computer has the previews. On a phone or a tablet they are left out, so the bar starts at undo and Page, the way out of edit mode, is in view with
// Publish and no chevron. Their group goes whole: none is drawn and none is a Tab stop.
export const NoPreviewsOffAComputer: Story = {
  args: { mode: "page", status: "unpublished", device: "desktop", canUndo: true },
  play: async ({ canvas, canvasElement }) => {
    const bar = canvasElement.querySelector<HTMLElement>(".editor-bar")!;
    await waitFor(() => expect(bar.dataset.more).toBeDefined());
    const shown = [...bar.querySelectorAll<HTMLElement>("button")].filter((b) => b.getClientRects().length).map((b) => b.getAttribute("aria-label") ?? b.textContent);
    if (!matchMedia("(max-width: 767px), (hover: none), (pointer: coarse)").matches) return expect(shown.slice(0, 3)).toEqual(["Phone preview", "Tablet preview", "Desktop preview"]);
    await waitFor(() => expect(bar.dataset.more).toBe("none"));
    await expect(shown).toEqual(["Undo", "Redo", "Page", "Publish"]);
    await expect(canvas.queryByRole("button", { name: "Phone preview" })).toBeNull();
    const [strip, undo, page] = [bar.querySelector(".editor-scroll")!, canvas.getByRole("button", { name: "Undo" }), canvas.getByRole("button", { name: "Page" })].map((el) => el.getBoundingClientRect());
    await expect(Math.abs(undo.left - strip.left)).toBeLessThanOrEqual(1);
    await expect(page.right).toBeLessThanOrEqual(strip.right + 1);
    // No hairline ahead of undo: its group starts the bar.
    await expect(getComputedStyle(canvas.getByRole("button", { name: "Undo" }).parentElement!, "::before").content).toBe("none");
    await expect(bar.getBoundingClientRect().right).toBeLessThanOrEqual(document.documentElement.clientWidth);
  },
};

// The widest element tools, whole in the strip too.
export const WholeControlsImage: Story = {
  args: image,
  play: ({ canvasElement }) => expectWholeControls(canvasElement),
};

// Tab reaches the first control, ringed in --ground inside it. Publish is Marking pink, so its ring is Ink in both themes.
export const PublishFocus: Story = {
  args: { mode: "page", status: "unpublished" },
  play: async ({ canvas, canvasElement, userEvent }) => {
    const publish = canvas.getByRole("button", { name: "Publish" });
    const first = [...canvasElement.querySelectorAll<HTMLElement>(".editor-track .editor-btn")].find((control) => control.getClientRects().length)!;
    await userEvent.tab();
    for (let i = 0; i < 12 && document.activeElement !== first; i++) await userEvent.tab();
    await expect(first).toHaveFocus();
    await expectFocusUnderscore(first);
    for (let i = 0; i < 12 && document.activeElement !== publish; i++) await userEvent.tab();
    await expect(publish).toHaveFocus();
    expectFocusPill(publish, "--ground");
    await expect(getComputedStyle(publish).backgroundColor).toBe(tokenColor("--color-signal"));
  },
};

// A control disabled by its prop fades its label, not its box, so a focus outline on it keeps full strength; it fires nothing.
export const DisabledFadesLabel: Story = {
  args: { mode: "block", canMoveUp: false },
  play: async ({ canvas, userEvent }) => {
    const up = canvas.getByRole("button", { name: "Move up" });
    const down = canvas.getByRole("button", { name: "Move down" });
    await expect(up).toHaveAttribute("aria-disabled", "true");
    await userEvent.click(up);
    await expect(onAction).not.toHaveBeenCalledWith("up");
    await expect(down).not.toHaveAttribute("aria-disabled");
    await expect(getComputedStyle(up).opacity).toBe("1");
    await expect(getComputedStyle(up).color).not.toBe(getComputedStyle(down).color);
  },
};

// The layers hang from the menu or the chip, or sit on the page. Every one takes the 2px corner and every action in one is a pill.
const expectCorner = async (canvasElement: HTMLElement, selector: string) => {
  for (const surface of canvasElement.querySelectorAll(selector)) await expect(radii(surface)).toEqual([2, 2, 2, 2]);
  await expect(canvasElement.querySelector(selector)).not.toBeNull();
};

export const PageMenuLayer: Story = {
  render: () => (
    <StatusChip status="saved" toolsOpen pageOpen onAction={onAction}>
      <PageMenu title="Atlas" onAction={fn()} onDelete={fn()} onDiscard={fn()} onClose={fn()} />
    </StatusChip>
  ),
  play: async ({ canvasElement }) => {
    await expectCorner(canvasElement, ".editor-menu");
    await expectCorner(canvasElement, ".editor-menu .editor-btn");
  },
};

export const SettingsLayer: Story = {
  render: () => (
    <Look mode="block" settingsOpen>
      <SettingsPopover title="Settings" onClose={fn()}><label>Slug<input defaultValue="atlas" /></label></SettingsPopover>
    </Look>
  ),
  play: async ({ canvasElement }) => {
    await expectCorner(canvasElement, ".editor-popover");
    expect(getComputedStyle(canvasElement.querySelector(".editor-popover input")!).borderWidth).toMatch(/^0px 0px [12]px$/);
  },
};

export const LinkLayer: Story = {
  args: text,
  render: (args) => (
    <Look {...args}>
      <form className="editor-layer editor-surface">
        <label>Link address<input className="editor-input" autoFocus placeholder="https://example.com" /></label>
        <button type="submit" className="editor-btn">Set link</button>
        <button type="button" className="editor-btn">Cancel</button>
      </form>
    </Look>
  ),
  play: async ({ canvasElement }) => {
    await expectCorner(canvasElement, "form.editor-surface");
    expectFocusLine(canvasElement.querySelector<HTMLElement>("form .editor-input")!);
    for (const action of canvasElement.querySelectorAll("form.editor-surface .editor-btn")) expectInnerPill(action);
  },
};

export const PickerLayer: Story = {
  render: () => (
    <Seam open>
      <BlockPicker types={blockTypes} onPick={fn()} onClose={fn()} />
    </Seam>
  ),
  play: async ({ canvasElement }) => {
    await expectCorner(canvasElement, ".editor-picker");
    await expectCorner(canvasElement, ".editor-add-btn");
  },
};

export const SignInLayer: Story = {
  render: () => <SignInDialog onSubmit={fn()} onClose={fn()} />,
  play: async ({ canvasElement }) => {
    await expectCorner(canvasElement, ".editor-dialog");
    expectFocusLine(canvasElement.querySelector<HTMLElement>(".editor-dialog input")!);
    expectInnerPill(canvasElement.querySelector(".editor-dialog .editor-btn")!);
  },
};
