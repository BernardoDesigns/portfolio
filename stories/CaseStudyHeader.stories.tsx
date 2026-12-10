import type { Meta, StoryObj } from "@storybook/nextjs-vite";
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

// An empty summary renders nothing, so no gap is left between the details and the cover.
export const Empty: Story = { args: { summary: renderRichText(emptyDoc) } };
