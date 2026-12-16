import { useState, type ReactNode } from "react";
import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, waitFor } from "storybook/test";
import { BlockFrame, type Columns } from "@/components/editor/BlockFrame";
import { FitHeadline } from "@/components/FitHeadline";
import { PHOTOGRAPHY, PhotographyPage } from "@/components/PhotographyPage";
import { Seams } from "@/components/Seams";
import { HomePointer } from "@/lib/edit/home-pointer";
import { FALLBACK, PHOTOSTREAM } from "@/lib/flickr/photos";

// The Photography page, public and in edit mode. `Frame` stands in for the cms's wiring: it keeps the columns and whether
// the photos are selected, and hands both to the kit's BlockFrame.
function Frame({ columns: first, selected: on, children }: { columns: Columns; selected: boolean; children: ReactNode }) {
  const [columns, setColumns] = useState(first);
  const [selected, setSelected] = useState(on);
  return (
    <BlockFrame movable={false} label="Photos" {...columns} selected={selected} onSelect={() => setSelected(true)} onDeselect={() => setSelected(false)} onResize={setColumns}>
      {children}
    </BlockFrame>
  );
}

const field = { role: "textbox", contentEditable: "plaintext-only", suppressContentEditableWarning: true } as const;

type Props = { editing?: boolean; selected?: boolean; heading?: string; sentence?: string; placement?: Columns; count?: number };
function Page({ editing = false, selected = false, heading = PHOTOGRAPHY.heading, sentence = PHOTOGRAPHY.sentence, placement = PHOTOGRAPHY.placement, count = 4 }: Props) {
  const shared = { photos: FALLBACK.slice(0, count), more: PHOTOSTREAM, placement };
  return (
    <>
      <Seams />
      <div className="site">
        {editing ? (
          <PhotographyPage
            {...shared}
            editing
            heading={<FitHeadline className="slab slab-heading"><span {...field} aria-label="Photography heading">{heading}</span></FitHeadline>}
            sentence={<p {...field} aria-label="Photography sentence">{sentence}</p>}
            frame={(block) => <Frame columns={placement} selected={selected}>{block}</Frame>}
          />
        ) : (
          <PhotographyPage {...shared} heading={heading} sentence={sentence} />
        )}
      </div>
    </>
  );
}

const meta = { title: "Photography", component: Page, parameters: { layout: "fullscreen" } } satisfies Meta<typeof Page>;
export default meta;
type Story = StoryObj<typeof meta>;

const rect = (element: Element) => element.getBoundingClientRect();
const wide = () => window.innerWidth >= 768;
// The photos' left and right edges in columns of the page's frame.
function edges(root: HTMLElement) {
  const [grid, photos] = [rect(root.querySelector(".photo-block")!), rect(root.querySelector(".photos")!)];
  return [photos.left, photos.right].map((x) => Number((((x - grid.left) / grid.width) * 12).toFixed(1)));
}

export const Public: Story = {
  play: async ({ canvasElement }) => {
    await expect(edges(canvasElement)).toEqual(window.innerWidth >= 700 ? [2, 10] : [0, 12]);
  },
};
export const PublicFullWidth: Story = { args: { placement: { start: 1, span: 12 } } };
export const NoSentence: Story = { args: { sentence: "" } };
export const NoPhotos: Story = { args: { count: 0 } };

// The longest heading kept is 40 characters. One word of it is set smaller and stays in its column.
export const LongestHeading: Story = {
  args: { heading: "Photographically Uncharacteristicallyest" },
  play: async ({ canvas }) => {
    await document.fonts.ready;
    const h1 = canvas.getByRole("heading", { level: 1 });
    await expect(h1.scrollWidth).toBeLessThanOrEqual(h1.clientWidth);
  },
};

export const Editing: Story = {
  args: { editing: true },
  play: async ({ canvas, canvasElement }) => {
    await expect(canvasElement.querySelectorAll(".photos a")).toHaveLength(0);
    const heading = canvas.getByRole("textbox", { name: "Photography heading" });
    heading.focus();
    await expect(getComputedStyle(heading).outlineStyle).toBe("dashed");
    await expect(edges(canvasElement)).toEqual(window.innerWidth >= 700 ? [2, 10] : [0, 12]);
  },
};

export const EditingEmpty: Story = {
  args: { editing: true, heading: "", sentence: "" },
  play: async ({ canvas }) => {
    for (const field of canvas.getAllByRole("textbox")) await waitFor(() => expect(rect(field).height).toBeGreaterThan(10));
  },
};

// Selected, the photos wear the block frame with four points and no handle. An arrow on a point moves that edge one column,
// and Esc lets go.
export const PhotosSelected: Story = {
  args: { editing: true, selected: true },
  play: async ({ canvas, canvasElement, userEvent }) => {
    await expect(canvas.queryByRole("button", { name: "Move block" })).toBeNull();
    if (!wide()) return expect(canvas.queryByRole("button", { name: "Resize left edge" })).toBeNull();
    const [frame, photos] = [rect(canvasElement.querySelector(".editor-frame")!), rect(canvasElement.querySelector(".photos")!)];
    await expect([frame.left + 2, frame.top + 2].map(Math.round)).toEqual([photos.left, photos.top].map(Math.round));
    canvas.getAllByRole("button", { name: "Resize right edge" })[0].focus();
    await userEvent.keyboard("{ArrowRight}");
    await waitFor(() => expect(edges(canvasElement)).toEqual([2, 11]));
    await userEvent.keyboard("{ArrowLeft}");
    await waitFor(() => expect(edges(canvasElement)).toEqual([2, 10]));
    await userEvent.keyboard("{Escape}");
    await expect(canvasElement.querySelector(".editor-frame")).toBeNull();
    await userEvent.click(canvasElement.querySelector(".photos img")!);
    await expect(canvasElement.querySelector(".editor-frame")).not.toBeNull();
  },
};

export const PhotosSelectedNarrow: Story = { args: { editing: true, selected: true, placement: { start: 5, span: 4 } } };
export const PhotosSelectedFull: Story = { args: { editing: true, selected: true, placement: { start: 1, span: 12 } } };

// The edit dot as /edit mounts it. Move a real pointer: the dot wears it over the page, and over the nav, the theme switch and
// More on Flickr the normal cursor is back.
export const EditingDot: Story = { args: { editing: true }, render: (args) => <><Page {...args} /><HomePointer /></> };
