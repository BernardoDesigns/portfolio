import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect } from "storybook/test";
import { CaseStudyHeader } from "@/components/blocks/CaseStudyHeader";
import { renderRichText } from "@/lib/puck/rich-text";
import { emptyDoc, sampleHeader, stress } from "./fixtures";
import { caseStudyFrame } from "./frame";
import { expectImagesOnSeams, loadAllImages } from "./measure";

const { title, client, role, year, summary, cover } = sampleHeader;

const meta = {
  title: "Blocks/CaseStudyHeader",
  component: CaseStudyHeader,
  decorators: [caseStudyFrame],
  parameters: { layout: "fullscreen" },
  args: { title, client, role, year, summary: renderRichText(summary), cover },
  play: async ({ canvasElement }) => {
    await loadAllImages(canvasElement);
    expectImagesOnSeams(canvasElement.querySelector("main")!);
  },
} satisfies Meta<typeof CaseStudyHeader>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const LongestString: Story = { args: { title: stress.title, role: stress.role } };

// Selected title text on the wall: ground fill, foreground type, the reverse of selection elsewhere.
export const WallSelection: Story = {
  play: async ({ canvasElement }) => {
    const wall = canvasElement.querySelector("h1")!;
    getSelection()?.selectAllChildren(wall);
    const tokenValue = (token: string) => {
      const probe = document.createElement("span");
      probe.style.color = `var(${token})`;
      document.body.append(probe);
      const value = getComputedStyle(probe).color;
      probe.remove();
      return value;
    };
    const selected = getComputedStyle(wall, "::selection");
    expect(selected.backgroundColor).toBe(tokenValue("--ground"));
    expect(selected.color).toBe(tokenValue("--fg"));
  },
};

// An empty summary renders nothing, so no gap is left between the details and the cover.
export const Empty: Story = { args: { summary: renderRichText(emptyDoc) } };
