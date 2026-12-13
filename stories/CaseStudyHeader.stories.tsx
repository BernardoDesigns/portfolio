import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect } from "storybook/test";
import { CaseStudyHeader } from "@/components/blocks/CaseStudyHeader";
import { renderRichText } from "@/lib/puck/rich-text";
import { emptyDoc, headerMetrics, multiSummary, sampleHeader, stress } from "./fixtures";
import { caseStudyFrame } from "./frame";
import { loadAllImages } from "./measure";

const { title, client, role, year, summary, cover } = sampleHeader;

/** The header's plays: no fill behind the title, the cover spans the window, and one rule only when there are metrics. */
async function expectHeader(canvasElement: HTMLElement, items: number) {
  await loadAllImages(canvasElement);
  const header = canvasElement.querySelector(".case-header")!;
  // No fill: the title's background is the same as an element with none (a span).
  expect(getComputedStyle(header.querySelector("h1")!).backgroundColor).toBe(getComputedStyle(header.querySelector(".case-eyebrow")!).backgroundColor);
  expect(getComputedStyle(header.querySelector("h1")!).backgroundImage).toBe("none");

  const image = header.querySelector("img")!.getBoundingClientRect();
  expect(Math.abs(image.left)).toBeLessThanOrEqual(1);
  expect(Math.abs(image.right - document.documentElement.clientWidth)).toBeLessThanOrEqual(1);

  const rules = [...header.querySelectorAll("*")].filter((el) => parseFloat(getComputedStyle(el).borderTopWidth) > 0);
  const list = header.querySelector("dl");
  if (items === 0) {
    expect(list).toBeNull();
    expect(rules).toHaveLength(0);
    return;
  }
  expect(list!.children).toHaveLength(items);
  // One rule, on the list: no item draws a border of its own.
  expect(rules).toEqual([list]);
  expect(getComputedStyle(list!).borderTopWidth).toBe("6px");
  for (const item of list!.children) expect(parseFloat(getComputedStyle(item).borderTopWidth)).toBe(0);
}

const meta = {
  title: "Blocks/CaseStudyHeader",
  component: CaseStudyHeader,
  decorators: [caseStudyFrame],
  parameters: { layout: "fullscreen" },
  args: { title, client, role, year, summary: renderRichText(summary), cover, metrics: headerMetrics },
  play: async ({ canvasElement }) => expectHeader(canvasElement, 3),
} satisfies Meta<typeof CaseStudyHeader>;

export default meta;
type Story = StoryObj<typeof meta>;

// Many items: Casetext's three metrics.
export const Default: Story = {};

export const OneMetric: Story = {
  args: { metrics: headerMetrics.slice(0, 1) },
  play: async ({ canvasElement }) => expectHeader(canvasElement, 1),
};

// Empty: no metrics, so no rule, no list and no gap.
export const NoMetrics: Story = {
  args: { metrics: [] },
  play: async ({ canvasElement }) => expectHeader(canvasElement, 0),
};

// Missing optional fields: no metrics and an empty summary, so neither leaves a gap.
export const MissingOptionalFields: Story = {
  args: { metrics: undefined, summary: renderRichText(emptyDoc) },
  play: async ({ canvasElement }) => {
    await expectHeader(canvasElement, 0);
    expect(canvasElement.querySelector(".case-header p")).toBeNull();
  },
};

// The longest title and role, and a metric label of 60 characters.
export const LongestString: Story = {
  args: { title: stress.title, role: stress.role, metrics: [{ value: stress.longValue, label: stress.label }, ...headerMetrics.slice(1)] },
};

// Only the first 3 draw: a 4th is dropped.
export const FourthDropped: Story = {
  args: { metrics: [...headerMetrics, { value: "4th", label: "Dropped" }] },
};

// A summary of several nodes: the headline sits 18px or more above the first, and the nodes are 20px apart.
export const MultiParagraphSummary: Story = {
  args: { summary: renderRichText(multiSummary) },
  play: async ({ canvasElement }) => {
    await expectHeader(canvasElement, 3);
    const nodes = [...canvasElement.querySelectorAll(".case-header > :is(p, ul)")];
    expect(nodes).toHaveLength(3);
    const title = canvasElement.querySelector(".case-header h1")!.getBoundingClientRect();
    expect(nodes[0].getBoundingClientRect().top - title.bottom).toBeGreaterThanOrEqual(17);
    for (let i = 1; i < nodes.length; i++) {
      expect(Math.round(nodes[i].getBoundingClientRect().top - nodes[i - 1].getBoundingClientRect().bottom)).toBe(20);
    }
  },
};

// The three values are read in order, the middots not at all.
export const EyebrowReading: Story = {
  play: async ({ canvasElement }) => {
    const eyebrow = canvasElement.querySelector(".case-eyebrow")!;
    expect([...eyebrow.querySelectorAll(":scope > span:not([aria-hidden])")].map((el) => el.textContent)).toEqual([client, role, String(year)]);
    expect(eyebrow.querySelectorAll('[aria-hidden="true"]')).toHaveLength(2);
  },
};
