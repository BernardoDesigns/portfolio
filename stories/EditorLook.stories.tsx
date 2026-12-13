import type { ReactNode } from "react";
import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, fn, waitFor } from "storybook/test";
import { BlockPicker } from "@/components/editor/BlockPicker";
import { PageMenu } from "@/components/editor/PageMenu";
import { StatusChip, type ElementMode } from "@/components/editor/PointerMenu";
import { SettingsPopover } from "@/components/editor/SettingsPopover";
import { SignInDialog } from "@/components/editor/SignInDialog";
import type { Device, Mark, SaveStatus } from "@/components/editor/types";
import { blockTypes } from "./fixtures";
import { Seam } from "./seam";
import { Selected } from "./selected";

// The editor look: 2px corners, the pill, controls with no boxes, a filled selected. Shot in light and dark; the widths
// (375, 768, 1280) come from the harness.
const ALL_MARKS: Mark[] = ["h2", "h3", "bold", "italic", "link", "list", "quote", "clear"];

const onAction = fn();
const onOutside = fn();

type LookProps = {
  // "page" is the page tools open above the status chip; the others are the pointer menu under a selected block.
  mode: "page" | ElementMode;
  marks?: Mark[];
  activeMarks?: Mark[];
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

// No control's box shows past the pill: the pill clips to its curve, the control at each end takes it on its outer side, and
// every inner control keeps the 2px corner. The pill ends on its pinned control (Publish), or on its last control when the
// strip has nothing more to show; with more to scroll to, no control takes the curve at that end.
async function expectInsidePill(canvasElement: HTMLElement) {
  const bar = canvasElement.querySelector<HTMLElement>(".editor-bar")!;
  await waitFor(() => expect(bar.dataset.more).toBeTruthy());
  await expect(getComputedStyle(bar).overflow).toBe("hidden");
  const [barTop] = radii(bar);
  await expect(barTop).toBeGreaterThanOrEqual(22);
  await expect(radii(canvasElement.querySelector(".editor-pointer, .editor-chip-wrap")!)).toEqual([0, 0, 0, 0]);
  const first = canvasElement.querySelector(".editor-track .editor-btn")!;
  const last = [...canvasElement.querySelectorAll(".editor-pinned > .editor-btn")].pop() ?? (bar.dataset.more === "none" ? [...canvasElement.querySelectorAll(".editor-track .editor-btn")].pop() : undefined);
  await expect(radii(first).slice(0, 2).every((r) => r >= 22)).toBe(true);
  if (last) await expect(radii(last).slice(2).every((r) => r >= 22)).toBe(true);
  for (const control of canvasElement.querySelectorAll(".editor-bar .editor-btn")) {
    const [tl, bl, tr, br] = radii(control);
    if (control !== first) expect([tl, bl], control.textContent ?? "").toEqual([2, 2]);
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

// The layers hang from the menu or the chip, or sit on the page, and every one takes the 2px corner.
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
    await expectCorner(canvasElement, ".editor-popover input");
  },
};

export const LinkLayer: Story = {
  args: text,
  render: (args) => (
    <Look {...args}>
      <form className="editor-layer editor-surface">
        <label>Link address<input className="editor-input" defaultValue="https://example.com" /></label>
        <button type="submit" className="editor-btn">Set link</button>
        <button type="button" className="editor-btn">Cancel</button>
      </form>
    </Look>
  ),
  play: async ({ canvasElement }) => {
    await expectCorner(canvasElement, "form.editor-surface");
    await expectCorner(canvasElement, "form.editor-surface .editor-btn");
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
    await expectCorner(canvasElement, ".editor-dialog input");
    await expectCorner(canvasElement, ".editor-dialog .editor-btn");
  },
};
