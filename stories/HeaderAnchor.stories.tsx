import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect } from "storybook/test";
import { HeaderAnchor } from "@/components/case/HeaderAnchor";
import { caseStudyFrame } from "./frame";

// The header anchor: the colonnade that stands where a case study's cover was. Each study's address draws its own.
const meta = {
  title: "Case/HeaderAnchor",
  component: HeaderAnchor,
  decorators: [(Story) => <header className="case-header"><Story /></header>, caseStudyFrame],
  parameters: { layout: "fullscreen" },
  args: { slug: "humblebundle" },
  play: async ({ canvasElement }) => {
    const anchor = canvasElement.querySelector(".case-anchor")!;
    const box = anchor.getBoundingClientRect();
    // Window edge to window edge.
    expect(Math.abs(box.left)).toBeLessThanOrEqual(1);
    expect(Math.abs(box.right - document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
    // Every column stands on a seam: a whole number of columns from the header's left edge.
    const header = canvasElement.querySelector(".case-header")!.getBoundingClientRect();
    for (const bay of anchor.querySelectorAll("span")) {
      const columns = (bay.getBoundingClientRect().left - header.left) / (header.width / 12);
      expect(Math.abs(columns - Math.round(columns))).toBeLessThan(0.01);
    }
  },
} satisfies Meta<typeof HeaderAnchor>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const AnotherStudy: Story = { args: { slug: "casetext-ai-research" } };
export const FromBothEdges: Story = { args: { slug: "gridspace-sift" } };
