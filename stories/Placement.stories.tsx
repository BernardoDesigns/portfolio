import { Fragment, type ReactNode } from "react";
import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect } from "storybook/test";
import { BeforeAfter } from "@/components/blocks/BeforeAfter";
import { Gallery } from "@/components/blocks/Gallery";
import { Metrics } from "@/components/blocks/Metrics";
import { Quote } from "@/components/blocks/Quote";
import { RichText } from "@/components/blocks/RichText";
import { SectionHeading } from "@/components/blocks/SectionHeading";
import type { Placement } from "@/lib/content/layout";
import { fullDoc, manyImages, manyMetrics, sampleBeforeAfter, sampleGallery, sampleMetrics, sampleQuote, sampleSectionHeading, stress, stressLabels } from "./fixtures";
import { caseStudyFrame } from "./frame";
import { loadAllImages } from "./measure";

// The five content blocks that take a placement (docs/specs/resize-every-block-site.md), on the article's 12 columns as the public
// page lays them out. Text sits on the left half as the neighbour; the block under test sits where `at` puts it.

const WIDE = () => window.innerWidth >= 768;
const NEIGHBOUR: Placement = { start: 1, span: 6 };
const BESIDE: Placement = { start: 7, span: 6 };
const NARROW: Placement = { start: 5, span: 4 };

const neighbour = <RichText key="text" doc={fullDoc} placement={NEIGHBOUR} />;

type Kind = "heading" | "quote" | "metrics" | "gallery" | "beforeAfter";
type Args = { kind: Kind; at?: Placement; stressed?: boolean; withNeighbour?: boolean };

const block = ({ kind, at, stressed }: Args): ReactNode => {
  switch (kind) {
    case "heading":
      return <SectionHeading {...sampleSectionHeading} title={stressed ? stress.title : sampleSectionHeading.title} placement={at} />;
    case "quote":
      return <Quote {...sampleQuote} text={stressed ? stress.quote : sampleQuote.text} placement={at} />;
    case "metrics":
      return <Metrics {...sampleMetrics} items={stressed ? manyMetrics.slice(0, 4) : sampleMetrics.items} placement={at} />;
    case "gallery":
      return <Gallery {...sampleGallery} columns={4} images={manyImages.slice(0, 8)} placement={at} />;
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

const ROOTS: Record<Kind, string> = { heading: ".section-heading", quote: ".quote", metrics: ".metrics", gallery: ".gallery", beforeAfter: ".before-after" };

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

export const HeadingBeside: Story = beside("heading");
export const MetricsBeside: Story = beside("metrics");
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

// Span 4 with the longest quote: it wraps, and its type stays on the quote size.
export const QuoteNarrowed: Story = {
  ...narrowed("quote"),
  play: async ({ canvasElement }) => {
    await expectPlaced(canvasElement, "quote", NARROW, false);
    const text = canvasElement.querySelector(".quote blockquote p")!;
    await expect(parseFloat(getComputedStyle(text).fontSize)).toBeGreaterThanOrEqual(18);
    await expect(text.getBoundingClientRect().right).toBeLessThanOrEqual(canvasElement.querySelector(".quote")!.getBoundingClientRect().right + 1);
  },
};

// Four figures, the most a study has, at span 4: from 768px they wrap onto more rows and keep their size.
export const MetricsNarrowed: Story = {
  ...narrowed("metrics"),
  play: async ({ canvasElement }) => {
    await expectPlaced(canvasElement, "metrics", NARROW, false);
    const figures = [...canvasElement.querySelectorAll(".metrics > div")].map((figure) => figure.getBoundingClientRect());
    await expect(figures).toHaveLength(4);
    if (WIDE()) await expect(new Set(figures.map((figure) => Math.round(figure.top))).size).toBeGreaterThan(1);
    for (const figure of canvasElement.querySelectorAll(".metrics dd")) await expect(figure.scrollWidth).toBeLessThanOrEqual(figure.clientWidth + 1);
  },
};

// A placed gallery divides its span evenly: images at least 2 columns wide (span 6 gives 3 a row, span 4 gives 2), the rest wrap onto
// more rows, outer edges on the gallery's own edges and the gap split on each side of the seam inside.
async function expectPerRow(canvasElement: HTMLElement, perRow: number) {
  const cells = [...canvasElement.querySelectorAll<HTMLElement>(".gallery li")];
  const root = canvasElement.querySelector(".gallery")!.getBoundingClientRect();
  const images = cells.map((cell) => cell.querySelector("img")!.getBoundingClientRect());
  if (!WIDE()) return;
  await expect(new Set(images.map((box) => Math.round(box.left))).size).toBe(perRow);
  await expect(Math.abs(images[0].left - root.left)).toBeLessThanOrEqual(1);
  await expect(Math.abs(images[perRow - 1].right - root.right)).toBeLessThanOrEqual(1);
  await expect(root.width / perRow).toBeGreaterThanOrEqual(2 * (canvasElement.querySelector("article")!.getBoundingClientRect().width / 12) - 1);
}

export const GalleryBeside: Story = {
  ...beside("gallery"),
  play: async ({ canvasElement }) => {
    await expectPlaced(canvasElement, "gallery", BESIDE, true);
    await expectPerRow(canvasElement, 3);
    // Touching the Text block at column 7, the gallery holds no text and stays flush to its columns.
    await expectTouching(canvasElement, ".gallery", true);
  },
};

export const GalleryNarrowed: Story = {
  ...narrowed("gallery"),
  play: async ({ canvasElement }) => {
    await expectPlaced(canvasElement, "gallery", NARROW, false);
    await expectPerRow(canvasElement, 2);
  },
};

export const BeforeAfterNarrowed: Story = narrowed("beforeAfter");

// A text block that starts in the column right after the Text block keeps half a row gap on that side, and the Text block on its own
// right side; a gallery in the same place stays flush. Under 768px nothing is padded.
async function expectTouching(canvasElement: HTMLElement, selector: string, flush: boolean) {
  const gap = parseFloat(getComputedStyle(canvasElement.querySelector("article")!).rowGap) / 2;
  const text = getComputedStyle(canvasElement.querySelector(".rich-text")!);
  const other = getComputedStyle(canvasElement.querySelector(selector)!);
  const want = WIDE() ? gap : 0;
  await expect(parseFloat(text.paddingRight)).toBeCloseTo(want, 1);
  await expect(parseFloat(text.paddingLeft)).toBe(0);
  await expect(parseFloat(other.paddingLeft)).toBeCloseTo(flush ? 0 : want, 1);
}

// The Text block and the quote touch at column 7, so the pair is the touching text pair; the Text block and the gallery touch there too.
export const QuoteBeside: Story = {
  ...beside("quote"),
  play: async ({ canvasElement }) => {
    await expectPlaced(canvasElement, "quote", BESIDE, true);
    await expectTouching(canvasElement, ".quote", false);
  },
};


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

// Unplaced, every one of the five keeps the columns it has today: no attribute, and its margins from 700px.
export const UnplacedKeepsItsColumns: Story = {
  render: () => (
    <>
      {(["heading", "quote", "metrics", "gallery", "beforeAfter"] as const).map((kind) => (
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
    await expect(Math.abs(at(".quote").left - (article.left + 2 * unit))).toBeLessThanOrEqual(1);
    for (const selector of [".metrics", ".gallery", ".before-after"]) await expect(Math.abs(at(selector).width - article.width)).toBeLessThanOrEqual(1);
  },
};
