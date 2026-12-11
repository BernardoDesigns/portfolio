import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect } from "storybook/test";
import { BeforeAfter } from "@/components/blocks/BeforeAfter";
import { mismatchedAfter, sampleBeforeAfter, stressLabels } from "./fixtures";
import { expectFocusRing } from "./focus-ring";
import { caseStudyFrame } from "./frame";
import { expectSpansColumns, loadAllImages } from "./measure";

const meta = {
  title: "Blocks/BeforeAfter",
  component: BeforeAfter,
  decorators: [caseStudyFrame],
  parameters: { layout: "fullscreen" },
  args: sampleBeforeAfter,
  // Criteria 12 and 13: one box over all 12 columns, with the slider laid over it.
  play: async ({ canvasElement }) => {
    await loadAllImages(canvasElement);
    expectSpansColumns(canvasElement.querySelector("main")!, ".ba-box");
  },
} satisfies Meta<typeof BeforeAfter>;

export default meta;
type Story = StoryObj<typeof meta>;

const slider = (root: HTMLElement) => root.querySelector<HTMLInputElement>(".ba-box input")!;

/** Criterion 17: the line and the grip lie fully inside the box. */
function expectHandleInside(root: HTMLElement) {
  const box = root.querySelector(".ba-box")!.getBoundingClientRect();
  for (const part of root.querySelectorAll(".ba-line, .ba-grip")) {
    const rect = part.getBoundingClientRect();
    expect(rect.left).toBeGreaterThanOrEqual(box.left - 0.5);
    expect(rect.right).toBeLessThanOrEqual(box.right + 0.5);
    expect(rect.top).toBeGreaterThanOrEqual(box.top - 0.5);
    expect(rect.bottom).toBeLessThanOrEqual(box.bottom + 0.5);
  }
}

// Opens at the sample's start, 50.
export const SliderStart: Story = {
  play: async ({ canvasElement }) => {
    await loadAllImages(canvasElement);
    expectSpansColumns(canvasElement.querySelector("main")!, ".ba-box");
    expect(slider(canvasElement)).toHaveValue("50");
    expect(slider(canvasElement)).toHaveAccessibleName("Before and after");
    expect(canvasElement.querySelector('[role="group"]')).toHaveAccessibleName("Before and after comparison");
    expect(canvasElement.querySelector(".ba-box")).not.toHaveAttribute("style");
  },
};

// The harness moves a real pointer onto the box: the grip trades the two colors.
export const Hover: Story = { parameters: { harness: { hover: ".ba-box input" } } };

// Tab puts focus on the slider, and the grip draws the global 2px outline.
export const Focus: Story = {
  play: async ({ canvasElement, userEvent }) => {
    await userEvent.tab();
    expectFocusRing(canvasElement.querySelector<HTMLElement>(".ba-grip")!, slider(canvasElement));
  },
};

// Criteria 17 and 18: at 0 only the after image shows, and the slider says so.
export const SliderAt0: Story = {
  args: { startPosition: 0 },
  play: async ({ canvasElement }) => {
    await loadAllImages(canvasElement);
    expect(slider(canvasElement)).toHaveAttribute("aria-valuetext", "After only");
    expectHandleInside(canvasElement);
  },
};

export const SliderAt100: Story = {
  args: { startPosition: 100 },
  play: async ({ canvasElement }) => {
    await loadAllImages(canvasElement);
    expect(slider(canvasElement)).toHaveAttribute("aria-valuetext", "Before only");
    expectHandleInside(canvasElement);
  },
};

// Criteria 15, 18 and 22: the keys step by 5 and 25 and jump to the ends, the spoken value follows every change,
// focus stays on the slider, and the live DOM carries the one custom property.
export const KeysMoveTheDivider: Story = {
  play: async ({ canvasElement, userEvent }) => {
    await loadAllImages(canvasElement);
    await userEvent.tab();
    const input = slider(canvasElement);
    const box = canvasElement.querySelector<HTMLElement>(".ba-box")!;
    const press = async (key: string, value: number, spoken: string) => {
      await userEvent.keyboard(key);
      expect(input).toHaveValue(String(value));
      expect(input).toHaveAttribute("aria-valuetext", spoken);
      expect(input).toHaveFocus();
      expect(box.style.getPropertyValue("--ba-pos")).toBe(String(value));
    };
    await press("{ArrowRight}", 55, "Before 55 percent, after 45 percent");
    await press("{ArrowLeft}", 50, "Before 50 percent, after 50 percent");
    await press("{PageUp}", 75, "Before 75 percent, after 25 percent");
    await press("{PageDown}", 50, "Before 50 percent, after 50 percent");
    await press("{End}", 100, "Before only");
    await press("{Home}", 0, "After only");
    expectHandleInside(canvasElement);
  },
};

// One label empty, then both: nothing shows in its place and no gap is left.
export const OneLabelEmpty: Story = { args: { labels: { before: "", after: "After" } } };

export const BothLabelsEmpty: Story = {
  args: { labels: { before: "", after: "" } },
  play: async ({ canvasElement }) => {
    expect(canvasElement.querySelector(".ba-labels")).toBeNull();
  },
};

// A stand-in pair of about 30 characters each, so the two captions wrap inside their 6 columns at 375.
export const LongestString: Story = { args: { labels: stressLabels } };

// The after image has another shape (16 by 9 against 3 by 2): it is cropped to the before image's box, centered.
export const MismatchedShapes: Story = {
  args: { after: mismatchedAfter, labels: stressLabels, startPosition: 30 },
  play: async ({ canvasElement }) => {
    await loadAllImages(canvasElement);
    const [before, after] = canvasElement.querySelectorAll<HTMLImageElement>(".ba-box img");
    expect(after.getBoundingClientRect().height).toBeCloseTo(before.getBoundingClientRect().height, 0);
    expect(getComputedStyle(after).objectFit).toBe("cover");
  },
};
