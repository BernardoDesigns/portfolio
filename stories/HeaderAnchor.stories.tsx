import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect } from "storybook/test";
import { HeaderAnchor } from "@/components/case/HeaderAnchor";
import { caseStudyFrame } from "./frame";

// The header anchor: the lines laid where a case study's cover was. Each study's address draws its own wave.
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
    // The lines lie under the slab, one below the other, clear of each other and of the ground line.
    const { offsetHeight: slab } = anchor.querySelector<HTMLElement>(".case-anchor-slab")!;
    const ground = anchor.querySelector<HTMLElement>(".case-anchor-foot")!.offsetTop;
    const places = new Map([...anchor.querySelectorAll<HTMLElement>("span")].filter((line) => line.offsetHeight > 0).map((line) => [line.offsetTop, line.offsetHeight]));
    expect(places.size).toBe(window.innerWidth < 700 ? 5 : 7);
    let end = slab;
    for (const [top, height] of places) {
      expect(top).toBeGreaterThan(end);
      end = top + height;
    }
    expect(end).toBeLessThan(ground);
  },
} satisfies Meta<typeof HeaderAnchor>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const AnotherStudy: Story = { args: { slug: "casetext-ai-research" } };
export const FromBothEdges: Story = { args: { slug: "gridspace-sift" } };
