import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, userEvent, waitFor, within } from "storybook/test";
import { CaseStudyHeader } from "@/components/blocks/CaseStudyHeader";
import { FitHeadline } from "@/components/FitHeadline";
import { renderRichText } from "@/lib/puck/rich-text";
import { emptyDoc, fitTitles, headerMetrics, multiSummary, sampleHeader, stress } from "./fixtures";
import { caseStudyFrame } from "./frame";
import { expectWordsWhole, headlineSizes, loadAllImages } from "./measure";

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

// The unit, everything after the last digit, is set small and hung from the top of the digits; a leading sign stays.
// A value with no digit after which anything follows keeps one size. Each cell still reads as the value as typed.
export const MetricUnits: Story = {
  args: { metrics: [{ value: "+17.3%", label: "Engagement with featured bundles" }, { value: "14+ min", label: "Westlaw and LexisNexis" }, { value: "0", label: "No unit" }] },
  play: async ({ canvasElement }) => {
    const cells = [...canvasElement.querySelectorAll<HTMLElement>(".case-header dl dd")];
    expect(cells.map((dd) => dd.textContent)).toEqual(["+17.3%", "14+ min", "0"]);
    expect(cells.map((dd) => dd.querySelector(".metric-unit")?.textContent ?? null)).toEqual(["%", "+ min", null]);
    const unit = cells[0].querySelector<HTMLElement>(".metric-unit")!;
    const ratio = parseFloat(getComputedStyle(unit).fontSize) / parseFloat(getComputedStyle(cells[0]).fontSize);
    expect(ratio).toBeCloseTo(0.46, 2);
    // Hung from the top: the unit's top sits within the digits' line, never below their middle.
    const line = cells[0].getBoundingClientRect();
    const box = unit.getBoundingClientRect();
    expect(box.top).toBeGreaterThanOrEqual(line.top);
    expect(box.bottom).toBeLessThan(line.top + line.height * 0.75);
  },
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

// Headline fit: the short titles keep --type-headline, the title that broke today and a 20-letter word step down to fit.
export const Fit: Story = {
  render: (args) => (
    <>
      {Object.values(fitTitles).map((text) => (
        <CaseStudyHeader key={text} {...args} title={text} metrics={[]} />
      ))}
    </>
  ),
  play: async ({ canvasElement }) => {
    await document.fonts.ready;
    const [short, clinic, long, word] = [...canvasElement.querySelectorAll<HTMLElement>(".case-header h1")];
    for (const h1 of [short, clinic]) {
      const { size, full } = headlineSizes(h1);
      expect(size).toBe(full);
    }
    const { size: wordSize, full } = headlineSizes(word);
    expect(wordSize).toBeLessThan(full);
    for (const h1 of [short, clinic, long, word]) expectWordsWhole(h1);
    // The title that broke: RESEARCHERS sets at --type-headline when it fits, else within 2px of the size that exactly fills the h1.
    const { size } = headlineSizes(long);
    const widest = expectWordsWhole(long);
    if (size < full) expect(size * (long.clientWidth / widest - 1)).toBeLessThanOrEqual(2);
    else expect(widest).toBeLessThanOrEqual(long.clientWidth);
  },
};

// Editing: the canvas hands the header an inline field, so the fit follows what is typed.
export const FitWhileTyping: Story = {
  args: {
    title: (<span contentEditable suppressContentEditableWarning>Atlas</span>) as unknown as string,
    headline: (title) => <FitHeadline>{title}</FitHeadline>,
    metrics: [],
  },
  play: async ({ canvasElement }) => {
    await document.fonts.ready;
    const h1 = canvasElement.querySelector<HTMLElement>(".case-header h1")!;
    const field = h1.querySelector<HTMLElement>("[contenteditable]")!;
    expect(headlineSizes(h1).size).toBe(headlineSizes(h1).full);
    await userEvent.click(field);
    await userEvent.keyboard("{End} " + fitTitles.word);
    await waitFor(() => expect(h1.style.getPropertyValue("--headline-fit")).not.toBe(""));
    expect(headlineSizes(h1).size).toBeLessThan(headlineSizes(h1).full);
    expectWordsWhole(h1);
  },
};

// On /edit the cms passes an "Add a highlight" button while there are fewer than 3 metrics (docs/specs/hero-fixed.md, 1 and 2).
const addButton = <button type="button">Add a highlight</button>;

/** The add cell: last in the row, the same width and top as a metric, under the one rule; none once there are 3. */
async function expectAddCell(canvasElement: HTMLElement, metrics: number) {
  const list = canvasElement.querySelector<HTMLElement>(".case-header dl")!;
  const cell = list.querySelector<HTMLElement>(":scope > .case-add-metric");
  if (metrics === 3) {
    expect(cell).toBeNull();
    expect(list.children).toHaveLength(3);
    return;
  }
  expect(list.children).toHaveLength(metrics + 1);
  expect(list.lastElementChild).toBe(cell);
  expect(getComputedStyle(list).borderTopWidth).toBe("6px");
  const button = within(cell!).getByRole("button", { name: "Add a highlight" });
  const style = getComputedStyle(button);
  expect(style.borderTopStyle).toBe("dashed");
  expect(style.borderTopWidth).toBe("1px");
  expect(style.textTransform).toBe("uppercase");
  expect(style.color).toBe(getComputedStyle(list).borderTopColor);
  if (metrics > 0) {
    const [first, last] = [list.firstElementChild!.getBoundingClientRect(), cell!.getBoundingClientRect()];
    expect(Math.abs(last.width - first.width)).toBeLessThanOrEqual(1);
    if (window.innerWidth >= 768) expect(Math.abs(last.top - first.top)).toBeLessThanOrEqual(1);
  }
}

export const AddNumberEmpty: Story = {
  args: { metrics: [], addMetric: addButton },
  play: async ({ canvasElement }) => expectAddCell(canvasElement, 0),
};

export const AddNumberOne: Story = {
  args: { metrics: headerMetrics.slice(0, 1), addMetric: addButton },
  play: async ({ canvasElement }) => expectAddCell(canvasElement, 1),
};

// Each number's remove control: hidden until its cell is hovered or holds focus, then at the cell's top right.
export const RemoveNumber: Story = {
  args: {
    metrics: headerMetrics.slice(0, 2),
    addMetric: addButton,
    removeMetric: (i) => (
      <button type="button" aria-label={`Remove highlight ${i + 1}`}>
        ×
      </button>
    ),
  },
  play: async ({ canvas }) => {
    const button = canvas.getByRole("button", { name: "Remove highlight 1" });
    const cell = button.closest<HTMLElement>(".case-header > dl > div")!;
    await expect(getComputedStyle(button).opacity).toBe("0");
    button.focus();
    await expect(getComputedStyle(button).opacity).toBe("1");
    const [b, c] = [button.getBoundingClientRect(), cell.getBoundingClientRect()];
    await expect(Math.abs(b.right - c.right)).toBeLessThanOrEqual(1);
    await expect(Math.abs(b.top - c.top)).toBeLessThanOrEqual(1);
    await expect(b.width).toBe(24);
  },
};

export const AddNumberFull: Story = {
  args: { addMetric: addButton },
  play: async ({ canvasElement }) => expectAddCell(canvasElement, 3),
};

// A new study, as createStudy makes it: no cover yet (an empty src, 1 by 1). The slot holds the cover's place, edge to edge.
const noCover = { src: "", alt: "", width: 1, height: 1 };
async function expectCoverSlot(canvasElement: HTMLElement) {
  const slot = canvasElement.querySelector<HTMLElement>(".case-header > .empty-slot")!;
  await expect(slot).toHaveTextContent("Cover");
  const box = slot.getBoundingClientRect();
  await expect(Math.abs(box.left)).toBeLessThanOrEqual(1);
  await expect(Math.abs(box.right - document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
  await expect(Math.abs(box.width / box.height - 16 / 9)).toBeLessThan(0.02);
  return box;
}

export const NoCover: Story = {
  args: { cover: noCover, metrics: [] },
  play: async ({ canvasElement }) => {
    await expectCoverSlot(canvasElement);
    await expect(canvasElement.querySelector(".case-header img")).toBeNull();
  },
};

// On the editor canvas the cover's own img stays, with no file, exactly over the slot: a press on the slot lands on the
// cover, which is what the editor selects and replaces.
export const NoCoverOnCanvas: Story = {
  args: { cover: noCover, metrics: [], addMetric: addButton, removeMetric: () => null },
  play: async ({ canvasElement }) => {
    const slot = await expectCoverSlot(canvasElement);
    const cover = canvasElement.querySelector<HTMLElement>(".case-header > img")!;
    const over = cover.getBoundingClientRect();
    for (const side of ["left", "top", "width", "height"] as const) await expect(Math.abs(over[side] - slot[side])).toBeLessThanOrEqual(1);
    await expect(document.elementFromPoint(slot.left + slot.width / 2, slot.top + slot.height / 2)).toBe(cover);
    // The highlights row starts under the slot, not over it.
    await expect(canvasElement.querySelector(".case-header > dl")!.getBoundingClientRect().top).toBeGreaterThanOrEqual(slot.bottom);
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
