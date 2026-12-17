import { Fragment, type ReactNode } from "react";
import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect } from "storybook/test";
import { BeforeAfter } from "@/components/blocks/BeforeAfter";
import { RichText } from "@/components/blocks/RichText";
import { SectionHeading } from "@/components/blocks/SectionHeading";
import type { Placement } from "@/lib/content/layout";
import { fullDoc, sampleBeforeAfter, sampleSectionHeading, stress, stressLabels } from "./fixtures";
import { caseStudyFrame } from "./frame";
import { loadAllImages } from "./measure";

// The content blocks that take a placement (docs/specs/resize-every-block-site.md), on the article's 12 columns as the public
// page lays them out. Text sits on the left half as the neighbour; the block under test sits where `at` puts it.

const WIDE = () => window.innerWidth >= 768;
const NEIGHBOUR: Placement = { start: 1, span: 6 };
const BESIDE: Placement = { start: 7, span: 6 };
const NARROW: Placement = { start: 5, span: 4 };

const neighbour = <RichText key="text" doc={fullDoc} placement={NEIGHBOUR} />;

type Kind = "heading" | "beforeAfter";
type Args = { kind: Kind; at?: Placement; stressed?: boolean; withNeighbour?: boolean };

const block = ({ kind, at, stressed }: Args): ReactNode => {
  switch (kind) {
    case "heading":
      return <SectionHeading {...sampleSectionHeading} title={stressed ? stress.title : sampleSectionHeading.title} placement={at} />;
    case "beforeAfter":
      return <BeforeAfter {...sampleBeforeAfter} labels={stressed ? stressLabels : sampleBeforeAfter.labels} placement={at} />;
  }
};

function Scene(args: Args) {
  return (
    <>
      {args.withNeighbour && neighbour}
      {block(args)}
    </>
  );
}

const meta = {
  title: "Blocks/Placed",
  component: Scene,
  decorators: [caseStudyFrame],
  parameters: { layout: "fullscreen" },
  args: { kind: "heading" },
} satisfies Meta<typeof Scene>;

export default meta;
type Story = StoryObj<typeof meta>;

const ROOTS: Record<Kind, string> = { heading: ".section-heading", beforeAfter: ".before-after" };

/** The block's root sits on the columns it was given from 768px, and fills the article's width under it. */
async function expectPlaced(canvasElement: HTMLElement, kind: Kind, at: Placement, beside: boolean) {
  await loadAllImages(canvasElement);
  const article = canvasElement.querySelector("article")!.getBoundingClientRect();
  const root = canvasElement.querySelector<HTMLElement>(ROOTS[kind])!;
  const box = root.getBoundingClientRect();
  const unit = article.width / 12;
  await expect(root.dataset.start).toBe(String(at.start));
  await expect(root.dataset.span).toBe(String(at.span));
  if (WIDE()) {
    await expect(Math.abs(box.left - (article.left + (at.start - 1) * unit))).toBeLessThanOrEqual(1);
    await expect(Math.abs(box.width - at.span * unit)).toBeLessThanOrEqual(1);
    const text = canvasElement.querySelector(".rich-text")?.getBoundingClientRect();
    if (beside && text) await expect(Math.abs(box.top - text.top)).toBeLessThanOrEqual(1);
  } else {
    await expect(Math.abs(box.width - article.width)).toBeLessThanOrEqual(1);
    const text = canvasElement.querySelector(".rich-text")?.getBoundingClientRect();
    if (beside && text) await expect(box.top).toBeGreaterThanOrEqual(text.bottom - 1);
  }
  // Reflow, never a scrollbar: nothing sticks out of the article at any placement.
  await expect(box.right).toBeLessThanOrEqual(article.right + 1);
  await expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(window.innerWidth);
}

const beside = (kind: Kind): Story => ({
  args: { kind, at: BESIDE, withNeighbour: true },
  play: ({ canvasElement }) => expectPlaced(canvasElement, kind, BESIDE, true),
});

const narrowed = (kind: Kind): Story => ({
  args: { kind, at: NARROW, stressed: true },
  play: ({ canvasElement }) => expectPlaced(canvasElement, kind, NARROW, false),
});

// The Text block and the heading touch at column 7, so the Text block is padded and the heading is not.
export const HeadingBeside: Story = {
  ...beside("heading"),
  play: async ({ canvasElement }) => {
    await expectPlaced(canvasElement, "heading", BESIDE, true);
    await expectTouching(canvasElement, ".section-heading");
  },
};
export const BeforeAfterBeside: Story = beside("beforeAfter");

// Span 4 with the longest title: the words wrap inside the 4 columns and the type stays the section size.
export const HeadingNarrowed: Story = {
  ...narrowed("heading"),
  play: async ({ canvasElement }) => {
    await expectPlaced(canvasElement, "heading", NARROW, false);
    const title = canvasElement.querySelector("h2")!;
    await expect(title.getBoundingClientRect().height).toBeGreaterThan(parseFloat(getComputedStyle(title).fontSize) * 1.5);
  },
};

export const BeforeAfterNarrowed: Story = narrowed("beforeAfter");

// The Text block touches the block on its right, so it keeps a full row gap on its right side. The block on the right gets no padding,
// text or not: its type sits flush on its seam. Under 768px nothing is padded.
async function expectTouching(canvasElement: HTMLElement, selector: string) {
  const gap = parseFloat(getComputedStyle(canvasElement.querySelector("article > :nth-child(2)")!).marginTop);
  const text = getComputedStyle(canvasElement.querySelector(".rich-text")!);
  const other = getComputedStyle(canvasElement.querySelector(selector)!);
  await expect(parseFloat(text.paddingRight)).toBeCloseTo(WIDE() ? gap : 0, 1);
  await expect(parseFloat(text.paddingLeft)).toBe(0);
  await expect(parseFloat(other.paddingLeft)).toBe(0);
  await expect(parseFloat(other.paddingRight)).toBe(0);
}

// The hover outline hugs the block's own columns, the box the selected frame draws around, never the wrapper's full grid.
// A placed block's hover is the CanvasGrid story's HoverInAPair, through the real frame and drop zone.
function Hovered() {
  return (
    <div data-edit-canvas="">
      <div className="editor-block" data-edit-hover="">
        <button type="button" className="editor-pick" aria-label="Section heading" tabIndex={-1} />
        <SectionHeading {...sampleSectionHeading} />
      </div>
    </div>
  );
}

async function expectOutlineOnBlock(canvasElement: HTMLElement) {
  const wrapper = canvasElement.querySelector<HTMLElement>(".editor-block")!;
  const root = canvasElement.querySelector<HTMLElement>(".section-heading")!;
  await expect(getComputedStyle(wrapper).outlineStyle).toBe("none");
  const style = getComputedStyle(root);
  await expect([style.outlineStyle, style.outlineWidth]).toEqual(["dashed", "1px"]);
  // The outline belongs to the block's own box, which is narrower than the wrapper that spans the grid.
  if (WIDE()) await expect(root.getBoundingClientRect().width).toBeLessThan(wrapper.getBoundingClientRect().width - 1);
}

export const HoverOutline: Story = {
  render: () => <Hovered />,
  parameters: { harness: { hover: false } },
  play: async ({ canvasElement }) => {
    await expectOutlineOnBlock(canvasElement);
    // 2 to 9 on the wide page: its box hugs those columns.
    if (WIDE()) {
      const article = canvasElement.querySelector("article")!.getBoundingClientRect();
      const box = canvasElement.querySelector(".section-heading")!.getBoundingClientRect();
      await expect(Math.abs(box.left - (article.left + article.width / 12))).toBeLessThanOrEqual(1);
      await expect(Math.abs(box.width - (article.width * 8) / 12)).toBeLessThanOrEqual(1);
    }
  },
};

// Unplaced, every one keeps the columns it has today: no attribute, and its margins from 700px.
export const UnplacedKeepsItsColumns: Story = {
  render: () => (
    <>
      {(["heading", "beforeAfter"] as const).map((kind) => (
        <Fragment key={kind}>{block({ kind })}</Fragment>
      ))}
    </>
  ),
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelectorAll("[data-start], [data-span]")).toHaveLength(0);
    if (!WIDE()) return;
    const article = canvasElement.querySelector("article")!.getBoundingClientRect();
    const unit = article.width / 12;
    const at = (selector: string) => canvasElement.querySelector(selector)!.getBoundingClientRect();
    await expect(Math.abs(at(".section-heading").left - (article.left + unit))).toBeLessThanOrEqual(1);
    await expect(Math.abs(at(".before-after").width - article.width)).toBeLessThanOrEqual(1);
  },
};
