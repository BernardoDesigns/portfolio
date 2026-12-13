import type { ReactNode } from "react";
import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, fn, waitFor } from "storybook/test";
import { BlockPicker } from "@/components/editor/BlockPicker";
import { FloatingBar, type Mark } from "@/components/editor/FloatingBar";
import { PageMenu } from "@/components/editor/PageMenu";
import { SettingsPopover } from "@/components/editor/SettingsPopover";
import { SignInDialog } from "@/components/editor/SignInDialog";
import { blockTypes } from "./fixtures";
import { Seam } from "./seam";

// The editor look: 2px corners, the pill bar, controls with no boxes, a filled selected. Shot in light and dark; the widths
// (375, 768, 1280) come from the harness.
const ALL_MARKS: Mark[] = ["h2", "h3", "bold", "italic", "link", "list", "quote", "clear"];

const meta = {
  title: "Editor/EditorLook",
  component: FloatingBar,
  parameters: { layout: "fullscreen" },
  args: { mode: "page", onAction: fn(), onDone: fn(), onExit: fn() },
} satisfies Meta<typeof FloatingBar>;

export default meta;
type Story = StoryObj<typeof meta>;

const radii = (element: Element) => {
  const style = getComputedStyle(element);
  return [style.borderTopLeftRadius, style.borderBottomLeftRadius, style.borderTopRightRadius, style.borderBottomRightRadius].map(parseFloat);
};

// No control's box shows past the pill: the bar clips to its curve, the control at each end takes it on its outer side, and
// every inner control keeps the 2px corner.
async function expectInsidePill(canvasElement: HTMLElement) {
  const bar = canvasElement.querySelector(".editor-bar")!;
  await expect(getComputedStyle(bar).overflow).toBe("hidden");
  const [barTop] = radii(bar);
  await expect(barTop).toBeGreaterThanOrEqual(22);
  await expect(radii(canvasElement.querySelector(".editor-bar-wrap")!)).toEqual([0, 0, 0, 0]);
  const first = canvasElement.querySelector(".editor-track .editor-btn")!;
  const last = [...canvasElement.querySelectorAll(".editor-pinned > .editor-btn")].pop()!;
  await expect(radii(first).slice(0, 2).every((r) => r >= 22)).toBe(true);
  await expect(radii(last).slice(2).every((r) => r >= 22)).toBe(true);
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
  args: { ...image, status: "error" },
  play: async ({ canvasElement }) => {
    const strip = canvasElement.querySelector<HTMLElement>(".editor-scroll")!;
    strip.scrollLeft = strip.scrollWidth;
    await waitFor(() => expect(canvasElement.querySelector<HTMLElement>(".editor-bar")!.dataset.more).not.toBe("right"));
    await expectInsidePill(canvasElement);
  },
};

// The layers hang from the bar or sit on the page, and every one takes the 2px corner.
const layerFrame = (layer: ReactNode) => (
  <FloatingBar mode="block" onAction={fn()} onDone={fn()} onExit={fn()}>
    {layer}
  </FloatingBar>
);
const expectCorner = async (canvasElement: HTMLElement, selector: string) => {
  for (const surface of canvasElement.querySelectorAll(selector)) await expect(radii(surface)).toEqual([2, 2, 2, 2]);
  await expect(canvasElement.querySelector(selector)).not.toBeNull();
};

export const PageMenuLayer: Story = {
  render: () => (
    <FloatingBar mode="page" pageOpen onAction={fn()} onDone={fn()} onExit={fn()}>
      <PageMenu title="Atlas" onAction={fn()} onDelete={fn()} onDiscard={fn()} onClose={fn()} />
    </FloatingBar>
  ),
  play: async ({ canvasElement }) => {
    await expectCorner(canvasElement, ".editor-menu");
    await expectCorner(canvasElement, ".editor-menu .editor-btn");
  },
};

export const SettingsLayer: Story = {
  render: () => layerFrame(<SettingsPopover title="Settings" onClose={fn()}><label>Slug<input defaultValue="atlas" /></label></SettingsPopover>),
  play: async ({ canvasElement }) => {
    await expectCorner(canvasElement, ".editor-popover");
    await expectCorner(canvasElement, ".editor-popover input");
  },
};

export const LinkLayer: Story = {
  args: text,
  render: (args) => (
    <FloatingBar {...args} pageOpen={false}>
      <form className="editor-layer editor-surface">
        <label>Link address<input className="editor-input" defaultValue="https://example.com" /></label>
        <button type="submit" className="editor-btn">Set link</button>
        <button type="button" className="editor-btn">Cancel</button>
      </form>
    </FloatingBar>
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
