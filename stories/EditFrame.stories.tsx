import type { ComponentType } from "react";
import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { Grain } from "@/components/Grain";
import { HomePage } from "@/components/home/HomePage";
import { IndexList } from "@/components/IndexRow";
import { Seams } from "@/components/Seams";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteNav } from "@/components/SiteNav";
import { FALLBACK } from "@/lib/github/activity";
import caseMeta from "./CaseStudy.stories";
import editMeta from "./EditPage.stories";
import { manyRows } from "./fixtures";

// The sketch sheet for docs/sketches/edit-frame: edit mode drawn with the site's own bar, footer and frame. Everything
// here is the real component. opt-2 (the bar pinned to the window's top) was killed and is only on the sheet.
const EditPage = editMeta.component as ComponentType<{ kit?: boolean }>;
const CaseStudy = caseMeta.component as ComponentType<{ stressed: boolean }>;

const home = (
  <HomePage
    editing
    activity={FALLBACK}
    index={<IndexList rows={manyRows.slice(0, 3)} />}
    sentence={
      <div className="editor-block">
        <div className="rich-text home-bio">
          <div className="ProseMirror" role="textbox" aria-multiline="true" aria-label="Home sentence" contentEditable suppressContentEditableWarning>
            <p>I design and build products people come back to.</p>
          </div>
        </div>
      </div>
    }
  />
);

const meta = { title: "Sketch/Edit mode keeps the frame", parameters: { layout: "fullscreen" } } satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

// The public twin: what a visitor sees, and what edit mode has to look like.
export const CasePublic: Story = {
  render: () => (
    <>
      <Grain />
      <div className="site">
        <SiteNav />
        <CaseStudy stressed={false} />
        <SiteFooter className="case-foot" />
      </div>
    </>
  ),
};

// Today: the editor draws the article alone.
export const CaseToday: Story = { render: () => <><Grain /><EditPage /></> };

// opt-1: the bar and footer are part of the page, in the canvas, and scroll with it.
export const CaseInPage: Story = {
  render: () => (
    <>
      <Grain />
      <SiteNav editing />
      <EditPage />
      <SiteFooter className="case-foot" />
    </>
  ),
};

// Home today: no frame around it, so it runs to the window's edges with no seams.
export const HomeToday: Story = { render: () => <main>{home}</main> };

// Home with the site's frame back: grain, seams and the content frame, as the public home has.
export const HomeFramed: Story = {
  render: () => (
    <>
      <Grain />
      <Seams />
      <div className="site">
        <main>{home}</main>
      </div>
    </>
  ),
};
