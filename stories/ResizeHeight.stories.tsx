import { useState, type ReactNode } from "react";
import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, waitFor } from "storybook/test";
import { BeforeAfter } from "@/components/blocks/BeforeAfter";
import { Divider } from "@/components/blocks/Divider";
import { Embed } from "@/components/blocks/Embed";
import { Image } from "@/components/blocks/Image";
import { RichText } from "@/components/blocks/RichText";
import { SectionHeading } from "@/components/blocks/SectionHeading";
import { Spacer } from "@/components/blocks/Spacer";
import { Video } from "@/components/blocks/Video";
import { AddBlockLine } from "@/components/editor/AddBlockLine";
import { BlockFrame, type Columns } from "@/components/editor/BlockFrame";
import { aspectOf, DIVIDER_HEIGHT, EMBED_HEIGHT, MEDIA_HEIGHT, shapeOf, SPACER_HEIGHT, spaceOf, TEXT_HEIGHT, type Height } from "@/components/editor/heights";
import type { RichTextDoc } from "@/lib/puck/rich-text";
import { loopVideo, sampleBeforeAfter, sampleEmbed, sampleImage, sampleSectionHeading, sampleVideo } from "./fixtures";
import { caseStudyFrame } from "./frame";

// Every block's corner points move up and down as well as sideways (docs/specs/resize-height.md). The stand-in keeps what the
// frame reports, as lib/puck does: a divider's space, a spacer's height, an embed's or a picture's shape, a text's least height.
type Props = { block: "Divider" | "Spacer" | "Embed" | "Image" | "Video" | "Loop" | "BeforeAfter" | "RichText" | "SectionHeading"; at?: number; columns?: Columns; src?: string; selected?: boolean };

const doc = (words: string): RichTextDoc => ({ type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: words }] }] });
const idle = { onMove: () => {}, onDragStart: () => {}, onDrag: () => {}, onDragEnd: () => {}, onResize: () => {} };
const line = <AddBlockLine onAdd={() => {}} />;
const Text = ({ children }: { children: string }) => (
  <BlockFrame {...idle} label={children} onSelect={() => {}} after={line}>
    <RichText doc={doc(children)} />
  </BlockFrame>
);

const picture = ({ width, height }: { width: number; height: number }) => (tall: number, wide: number) => shapeOf(tall, wide, width / height);

function Sized({ block, at, columns: first, src = "", selected = true }: Props) {
  const [value, setValue] = useState(at);
  const [columns, setColumns] = useState(first);
  const [on, setOn] = useState(selected);
  const kinds = {
    Divider: { range: DIVIDER_HEIGHT, node: <Divider space={value ?? 48} />, store: spaceOf },
    Spacer: { range: SPACER_HEIGHT, node: <Spacer height={value ?? 48} />, store: (height: number) => height },
    Embed: { range: EMBED_HEIGHT, node: <Embed {...sampleEmbed} src={src} aspect={value ?? 1} />, store: aspectOf },
    Image: { range: MEDIA_HEIGHT, node: <Image {...sampleImage} placement={columns} shape={value} puck={{ isEditing: true }} />, store: picture(sampleImage.image) },
    Video: { range: MEDIA_HEIGHT, node: <Video {...sampleVideo} placement={columns} shape={value} />, store: picture(sampleVideo.poster) },
    Loop: { range: MEDIA_HEIGHT, node: <Video {...loopVideo} placement={columns} shape={value} />, store: picture(loopVideo.poster) },
    BeforeAfter: { range: MEDIA_HEIGHT, node: <BeforeAfter {...sampleBeforeAfter} placement={columns} shape={value} />, store: picture(sampleBeforeAfter.before) },
    RichText: { range: TEXT_HEIGHT, node: <RichText doc={doc("A paragraph with room under it.")} minHeight={value} />, store: (height: number) => height || undefined },
    SectionHeading: { range: TEXT_HEIGHT, node: <SectionHeading {...sampleSectionHeading} minHeight={value} />, store: (height: number) => height || undefined },
  } satisfies Record<string, { range: Height; node: ReactNode; store: (height: number, width: number) => number | undefined }>;
  const { range, node, store } = kinds[block];
  return (
    <>
      <Text>The block above.</Text>
      <BlockFrame {...idle} {...columns} label={block} selected={on} onSelect={() => setOn(true)} onDeselect={() => setOn(false)} onResize={setColumns} height={range} onResizeHeight={(height, width) => setValue(store(height, width))} after={line}>
        {node}
      </BlockFrame>
      <Text>The block below.</Text>
    </>
  );
}

const meta = {
  title: "Editor/Resize height",
  component: Sized,
  parameters: { layout: "fullscreen" },
  decorators: [caseStudyFrame],
} satisfies Meta<typeof Sized>;

export default meta;
type Story = StoryObj<typeof meta>;

const WIDE = () => window.innerWidth >= 768;
// What the block holds, read off the one custom property it writes.
const value = (root: HTMLElement) => parseFloat(root.querySelector<HTMLElement>(".divider, .spacer, .embed-box")!.style.cssText.split(":")[1]);
const point = (root: HTMLElement, corner: string) => root.querySelector<HTMLElement>(`.editor-point[data-corner="${corner}"]`)!;
const said = (root: HTMLElement) => [...root.querySelectorAll(".editor-block > [role=status]")].at(-1)!.textContent;
// The middle of the dot a person aims at, 6px outside the corner, and what a press there lands on.
const dot = (root: HTMLElement, corner: string) => {
  const box = root.querySelector(".editor-frame")!.getBoundingClientRect();
  return { x: corner[1] === "l" ? box.left - 4 : box.right + 4, y: corner[0] === "t" ? box.top - 4 : box.bottom + 4 };
};
const hit = ({ x, y }: { x: number; y: number }) => document.elementFromPoint(x, y)?.closest<HTMLElement>(".editor-point")?.dataset.corner;

async function drag(userEvent: { pointer: (input: never) => Promise<unknown> }, root: HTMLElement, corner: string, dx: number, dy: number) {
  const target = point(root, corner);
  const { x, y } = dot(root, corner);
  const steps = [{ keys: "[MouseLeft>]", target, coords: { clientX: x, clientY: y } }, { target, coords: { clientX: x + dx, clientY: y + dy } }, { keys: "[/MouseLeft]", target }];
  await userEvent.pointer(steps as never);
}

// The frame is the whole block: it starts where the block above ends, and ends where the block below starts.
export const DividerSelected: Story = {
  args: { block: "Divider", at: 48 },
  play: async ({ canvasElement, userEvent }) => {
    const frame = canvasElement.querySelector(".editor-frame")!.getBoundingClientRect();
    const [above, , below] = [...canvasElement.querySelectorAll(".editor-block")].map((block) => block.children[1].getBoundingClientRect());
    await expect(Math.abs(frame.top + 2 - above.bottom)).toBeLessThanOrEqual(1);
    await expect(Math.abs(frame.bottom - 2 - below.top)).toBeLessThanOrEqual(1);
    await expect(Math.round(frame.height - 4)).toBe(102);
    // Down 32px on a bottom point: 16 more above the rule and 16 more below.
    await drag(userEvent, canvasElement, "br", 0, 32);
    await waitFor(() => expect(value(canvasElement)).toBe(64));
    await waitFor(() => expect(said(canvasElement)).toBe("64 pixels above and below"));
  },
};

// One drag, both ways: the width steps by columns and the height by 8px.
export const DividerBothWays: Story = {
  args: { block: "Divider", at: 48, columns: { start: 1, span: 12 } },
  play: async ({ canvasElement, userEvent }) => {
    if (!WIDE()) return;
    const column = canvasElement.querySelector("article")!.getBoundingClientRect().width / 12;
    await drag(userEvent, canvasElement, "br", -3 * column, 64);
    await waitFor(() => expect(value(canvasElement)).toBe(80));
    await waitFor(() => expect(Math.round(canvasElement.querySelector(".divider")!.getBoundingClientRect().width / column)).toBe(9));
  },
};

// The least a divider takes. Each dot still finds its own point, so the top ones grow it upward and the bottom ones downward.
export const DividerLeast: Story = {
  args: { block: "Divider", at: 32 },
  play: async ({ canvasElement }) => {
    if (!WIDE()) return;
    for (const corner of ["tl", "bl", "tr", "br"]) await expect(hit(dot(canvasElement, corner)), corner).toBe(corner);
  },
};

// A sideways drag with a wobble of a few pixels sets no height.
export const SpacerSelected: Story = {
  args: { block: "Spacer", at: 48, columns: { start: 1, span: 12 } },
  play: async ({ canvasElement, userEvent }) => {
    await drag(userEvent, canvasElement, "br", 0, 6);
    await expect(value(canvasElement)).toBe(48);
    await drag(userEvent, canvasElement, "tr", 0, -40);
    await waitFor(() => expect(value(canvasElement)).toBe(88));
    // Never past its range.
    await drag(userEvent, canvasElement, "br", 0, 900);
    await waitFor(() => expect(value(canvasElement)).toBe(240));
  },
};

export const SpacerLeast: Story = {
  args: { block: "Spacer", at: 8 },
  play: async ({ canvasElement }) => {
    if (!WIDE()) return;
    for (const corner of ["tl", "bl", "tr", "br"]) await expect(hit(dot(canvasElement, corner)), corner).toBe(corner);
  },
};

// Not selected, 8px tall: a press 15px off it still selects it.
export const SpacerPress: Story = {
  args: { block: "Spacer", at: 8, selected: false },
  play: async ({ canvasElement, userEvent }) => {
    const box = canvasElement.querySelector(".spacer")!.getBoundingClientRect();
    // A real press there, as the browser routes it: the band is the only part of the Tab stop that takes one.
    const under = document.elementFromPoint(box.left + 80, box.bottom + 15)!;
    await expect(under.getAttribute("aria-label")).toBe("Spacer");
    await userEvent.setup({ pointerEventsCheck: 0 }).click(under);
    await expect(canvasElement.querySelector(".editor-frame")).not.toBeNull();
  },
};

// Up and Down on a focused point: a bottom point grows the block on Down, a top point on Up.
export const Keys: Story = {
  args: { block: "Spacer", at: 48 },
  play: async ({ canvasElement, userEvent }) => {
    point(canvasElement, "bl").focus();
    await userEvent.keyboard("{ArrowDown}{ArrowDown}{ArrowUp}");
    await waitFor(() => expect(value(canvasElement)).toBe(56));
    point(canvasElement, "tl").focus();
    await userEvent.keyboard("{ArrowUp}");
    await waitFor(() => expect(value(canvasElement)).toBe(64));
    await waitFor(() => expect(said(canvasElement)).toBe("64 pixels tall"));
  },
};

// An embed: up and down changes its shape, not its caption's room, and the empty slot sizes the same way.
export const EmbedSelected: Story = {
  args: { block: "Embed", at: 16 / 9, columns: { start: 2, span: 10 } },
  play: async ({ canvasElement, userEvent }) => {
    const box = () => canvasElement.querySelector(".embed-box")!.getBoundingClientRect();
    const before = box();
    await drag(userEvent, canvasElement, "br", 0, 80);
    await waitFor(() => expect(Math.abs(box().height - before.height - 80)).toBeLessThanOrEqual(5));
    await expect(Math.abs(box().width - before.width)).toBeLessThanOrEqual(1);
  },
};

// With a live prototype: the canvas takes the press, not Figma.
export const EmbedLive: Story = {
  args: { block: "Embed", at: 16 / 9, columns: { start: 2, span: 10 }, src: sampleEmbed.src, selected: false },
  play: async ({ canvasElement, userEvent }) => {
    const box = canvasElement.querySelector(".embed-box")!;
    box.scrollIntoView({ block: "center" });
    const at = box.getBoundingClientRect();
    const under = document.elementFromPoint(at.left + at.width / 2, at.top + at.height / 2)!;
    await expect(under.tagName).not.toBe("IFRAME");
    await userEvent.click(under);
    await expect(canvasElement.querySelector(".editor-frame")).not.toBeNull();
  },
};

// A picture pulled down by a corner: taller, as wide as it was, and filled edge to edge, never stretched. Pushed back to its own
// height it is whole again.
const media = (block: Props["block"], box: string): Story => ({
  args: { block, columns: { start: 2, span: 8 } },
  play: async ({ canvasElement, userEvent }) => {
    const el = () => canvasElement.querySelector<HTMLElement>(box)!;
    await waitFor(() => expect(el().getBoundingClientRect().height).toBeGreaterThan(50));
    const before = el().getBoundingClientRect();
    await drag(userEvent, canvasElement, "br", 0, 120);
    await waitFor(() => expect(Math.abs(el().getBoundingClientRect().height - before.height - 120)).toBeLessThanOrEqual(5));
    await expect(Math.abs(el().getBoundingClientRect().width - before.width)).toBeLessThanOrEqual(1);
    const img = el().matches("img") ? el() : el().querySelector("img")!;
    await expect(getComputedStyle(img).objectFit).toBe("cover");
    await expect(Math.abs(img.getBoundingClientRect().height - el().getBoundingClientRect().height)).toBeLessThanOrEqual(1);
    await drag(userEvent, canvasElement, "br", 0, -120);
    await waitFor(() => expect(el().hasAttribute("data-shape")).toBe(false));
    await drag(userEvent, canvasElement, "tr", 0, 80);
    await waitFor(() => expect(Math.abs(el().getBoundingClientRect().height - before.height + 80)).toBeLessThanOrEqual(5));
  },
});
export const ImageBothWays = media("Image", ".block-image img");
export const VideoBothWays = media("Video", ".video-box");
export const LoopBothWays = media("Loop", ".video-box");
export const BeforeAfterBothWays = media("BeforeAfter", ".ba-box");

// Text and a heading: room under the words, which a push back up never cuts.
const words = (block: Props["block"], box: string): Story => ({
  args: { block, columns: { start: 2, span: 8 } },
  play: async ({ canvasElement, userEvent }) => {
    const el = () => [...canvasElement.querySelectorAll<HTMLElement>(box)].find((e) => e.closest(".editor-block")!.querySelector(".editor-frame"))!;
    await document.fonts.ready;
    const before = el().getBoundingClientRect().height;
    await drag(userEvent, canvasElement, "br", 0, 120);
    await waitFor(() => expect(Math.abs(el().getBoundingClientRect().height - before - 120)).toBeLessThanOrEqual(5));
    await drag(userEvent, canvasElement, "br", 0, -400);
    await waitFor(() => expect(Math.abs(el().getBoundingClientRect().height - before)).toBeLessThanOrEqual(1));
    await expect(el().style.cssText).toBe("");
  },
});
export const TextBothWays = words("RichText", ".rich-text");
export const HeadingBothWays = words("SectionHeading", ".section-heading");
