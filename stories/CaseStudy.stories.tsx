import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { archivoItalic } from "@/app/fonts/italic";
import { BeforeAfter } from "@/components/blocks/BeforeAfter";
import { CaseStudyHeader } from "@/components/blocks/CaseStudyHeader";
import { Divider } from "@/components/blocks/Divider";
import { Image as ImageBlock } from "@/components/blocks/Image";
import { RichText } from "@/components/blocks/RichText";
import { Seams } from "@/components/Seams";
import { SectionHeading } from "@/components/blocks/SectionHeading";
import { Spacer } from "@/components/blocks/Spacer";
import { Video } from "@/components/blocks/Video";
import { renderRichText } from "@/lib/puck/rich-text";
import {
  fullDoc,
  sampleDivider,
  sampleBeforeAfter,
  sampleHeader,
  sampleImage,
  sampleSectionHeading,
  sampleSpacer,
  sampleVideo,
  stress,
  stressLabels,
} from "./fixtures";
import { expectImagesOnSeams, expectReadingLines, expectSpansColumns, loadAllImages } from "./measure";

const { title, client, role, year, summary, cover } = sampleHeader;

// The same frame the layout draws, around the same article the cms renders: the header, then every block.
function CaseStudy({ stressed }: { stressed: boolean }) {
  return (
    <>
    <Seams />
    <main className={`case-study ${archivoItalic.variable}`}>
      <article>
        <CaseStudyHeader
          title={stressed ? stress.title : title}
          client={client}
          role={stressed ? stress.role : role}
          year={year}
          summary={renderRichText(summary)}
          cover={cover}
        />
        <SectionHeading {...sampleSectionHeading} title={stressed ? stress.title : sampleSectionHeading.title} />
        <RichText doc={fullDoc} />
        <ImageBlock {...sampleImage} size="inline" />
        <ImageBlock {...sampleImage} size="wide" caption={stressed ? stress.caption : sampleImage.caption} />
        <ImageBlock {...sampleImage} size="full" />
        <Video {...sampleVideo} caption={stressed ? stress.caption : sampleVideo.caption} />
        <BeforeAfter {...sampleBeforeAfter} labels={stressed ? stressLabels : sampleBeforeAfter.labels} />
        <Divider {...sampleDivider} />
        <Spacer {...sampleSpacer} />
      </article>
    </main>
    </>
  );
}

const meta = {
  title: "Blocks/CaseStudy",
  component: CaseStudy,
  parameters: { layout: "fullscreen" },
  args: { stressed: false },
  // Criteria 6 and 17, measured in the browser at whatever width the frame has.
  play: async ({ canvasElement }) => {
    await loadAllImages(canvasElement);
    expectReadingLines(canvasElement);
    expectImagesOnSeams(canvasElement.querySelector("main")!);
    expectSpansColumns(canvasElement.querySelector("main")!, ".video-box, .ba-box");
  },
} satisfies Meta<typeof CaseStudy>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Full: Story = {};

// The stand-in stress values in every block that takes them.
export const LongestString: Story = { args: { stressed: true } };
