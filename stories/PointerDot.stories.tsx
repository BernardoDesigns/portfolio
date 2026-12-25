import { useEffect, useRef, useState } from "react";
import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect } from "storybook/test";
import { CaseStudyHeader } from "@/components/blocks/CaseStudyHeader";
import { SectionHeading } from "@/components/blocks/SectionHeading";
import { PointerDot, pointFromEvent, type Point } from "@/components/editor/PointerDot";
import { renderRichText } from "@/lib/puck/rich-text";
import { IndexRow } from "@/components/IndexRow";
import { SiteNav } from "@/components/SiteNav";
import { caseStudyFrame } from "./frame";
import { sampleHeader, sampleSectionHeading } from "./fixtures";

const { title, client, role, year, summary, cover } = sampleHeader;

// The canvas the cms marks with data-edit-canvas: the header and a section heading, each in the editor's block wrapper. `over`
// puts the edit outline on the heading or on the headline, with the dot on it; `follow` makes the dot ride the real pointer.
function Scene({ point, over, follow, field }: { point: Point | null; over?: "heading" | "headline"; follow?: boolean; field?: boolean }) {
  const [at, setAt] = useState(point);
  const scene = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (over === "headline") scene.current!.querySelector("h1")!.setAttribute("data-edit-hover", "");
    // The block's box moves while fonts and images settle above it, so the dot is put on it again each time the scene resizes.
    const place = () => {
      const box = scene.current?.querySelector("[data-edit-hover]")?.getBoundingClientRect();
      if (box) setAt({ x: box.left + box.width * 0.7, y: box.top + box.height / 2 });
    };
    place();
    void document.fonts.ready.then(place);
    const watch = new ResizeObserver(place);
    watch.observe(scene.current!);
    return () => watch.disconnect();
  }, [over]);
  return (
    <div
      ref={scene}
      id="pointer-scene"
      data-edit-canvas=""
      style={{ display: "grid", gap: "var(--block-gap)", minHeight: "70svh" }}
      onPointerMove={follow ? (event) => setAt(pointFromEvent(event.nativeEvent)) : undefined}
      onPointerLeave={follow ? () => setAt(null) : undefined}
    >
      <div className="editor-block">
        <CaseStudyHeader title={title} client={client} role={role} year={year} summary={renderRichText(summary)} cover={cover} />
      </div>
      <div className="editor-block" data-edit-hover={over === "heading" ? "" : undefined}>
        <button type="button" className="editor-pick" aria-label="Section heading" tabIndex={-1} />
        <SectionHeading {...sampleSectionHeading} />
      </div>
      {field && <p contentEditable suppressContentEditableWarning tabIndex={0} aria-label="Open field" style={{ marginInline: "var(--col)" }}>Text being typed</p>}
      <PointerDot point={at} />
    </div>
  );
}

// A device with the given pointer: the page's media queries answer as set, and every other query answers as it does.
const device = (flags: { hover: boolean; reduced: boolean }) => () => {
  const real = window.matchMedia;
  const answer = (matches: boolean, media: string) => ({ matches, media, addEventListener() {}, removeEventListener() {} }) as unknown as MediaQueryList;
  window.matchMedia = (query) => (/hover: hover/.test(query) ? answer(flags.hover, query) : /reduced/.test(query) ? answer(flags.reduced, query) : real(query));
  return () => {
    window.matchMedia = real;
  };
};

const dot = (root: HTMLElement) => root.querySelector<HTMLElement>(".pointer-dot")!;
const frame = () => new Promise((done) => requestAnimationFrame(() => done(null)));

const meta = {
  title: "Editor/PointerDot",
  component: PointerDot,
  // The outline comes from the attribute and the dot from its point, so no state needs a real pointer on a control.
  parameters: { layout: "fullscreen", harness: { hover: false } },
  decorators: [caseStudyFrame],
  args: { point: { x: 240, y: 420 } },
  render: (args) => <Scene point={args.point} follow />,
} satisfies Meta<typeof PointerDot>;

export default meta;
type Story = StoryObj<typeof meta>;

// The dot on the pointer: a pencil in an Ink dot, 32px, centred on the point, and nothing under it takes a click.
export const Default: Story = {
  play: async ({ canvasElement }) => {
    const box = dot(canvasElement).getBoundingClientRect();
    await expect(dot(canvasElement).hidden).toBe(false);
    await expect([box.width, box.height]).toEqual([32, 32]);
    await expect([box.left + 16, box.top + 16]).toEqual([240, 420]);
    await expect(getComputedStyle(dot(canvasElement)).pointerEvents).toBe("none");
    await expect(dot(canvasElement).getAttribute("aria-hidden")).toBe("true");
  },
};

// What a click would grab wears a dashed 1px Ink outline.
export const Hover: Story = {
  render: (args) => <Scene point={args.point} over="heading" />,
  play: async ({ canvasElement }) => {
    // The outline is on the heading's own box, the one the frame draws around, and the wrapper that spans the grid has none.
    const wrapper = canvasElement.querySelector("[data-edit-hover]")!;
    await expect(getComputedStyle(wrapper).outlineStyle).toBe("none");
    const style = getComputedStyle(wrapper.querySelector(".section-heading")!);
    await expect([style.outlineStyle, style.outlineWidth]).toEqual(["dashed", "1px"]);
    await expect(style.outlineOffset).toBe("4px");
  },
};

// On the headline, which has no fill under it, the outline is the same as anywhere else: Ink, 4px outside the edge.
export const HoverOnTheHeadline: Story = {
  render: (args) => <Scene point={args.point} over="headline" />,
  play: async ({ canvasElement }) => {
    const title = canvasElement.querySelector("h1")!;
    const style = getComputedStyle(title);
    await expect([style.outlineStyle, style.outlineWidth, style.outlineOffset]).toEqual(["dashed", "1px", "4px"]);
    await expect(style.outlineColor).toBe(style.color);
  },
};

// A null point hides the dot: the pointer left the canvas, a key was pressed, or it is over a menu, a layer or an open field.
export const Hidden: Story = {
  args: { point: null },
  play: async ({ canvasElement }) => {
    await expect(dot(canvasElement).hidden).toBe(true);
    await expect(getComputedStyle(dot(canvasElement)).display).toBe("none");
  },
};

// An open field keeps the normal cursor, with no dot; what else a click would edit has none, and the ground keeps its own.
export const OpenField: Story = {
  args: { point: null },
  render: (args) => <Scene point={args.point} field />,
  play: async ({ canvasElement, canvas }) => {
    const field = canvas.getByLabelText("Open field");
    await expect(getComputedStyle(field).cursor).toBe("none");
    field.focus();
    await expect(getComputedStyle(field).cursor).toBe("auto");
    await expect(dot(canvasElement).hidden).toBe(true);
    await expect(getComputedStyle(canvasElement.querySelector("h1")!).cursor).toBe("none");
    await expect(getComputedStyle(canvasElement.querySelector("#pointer-scene")!).cursor).toBe("auto");
  },
};

// Follow a real mouse: the dot pours to the pointer once, then rides it, and rests when the hand rests.
export const Follow: Story = {
  args: { point: null },
  render: (args) => <Scene point={args.point} follow />,
};

// With Reduce motion on, the dot is on the pointer in the frame after it moves, with no trailing.
export const ReducedMotion: Story = {
  args: { point: null },
  render: (args) => <Scene point={args.point} follow />,
  beforeEach: device({ hover: true, reduced: true }),
  play: async ({ canvasElement, userEvent }) => {
    await userEvent.pointer({ target: canvasElement.querySelector("#pointer-scene")!, coords: { clientX: 300, clientY: 200 } });
    await frame();
    await expect(dot(canvasElement).style.translate).toBe("300px 200px");
    await userEvent.pointer({ coords: { clientX: 120, clientY: 340 } });
    await frame();
    await expect(dot(canvasElement).style.translate).toBe("120px 340px");
  },
};

// A device with no hovering, fine pointer (touch, pen) gets no dot, whatever the pointer does.
export const NoHoverDevice: Story = {
  args: { point: null },
  render: (args) => <Scene point={args.point} follow />,
  beforeEach: device({ hover: false, reduced: false }),
  play: async ({ canvasElement, userEvent }) => {
    await userEvent.pointer({ target: canvasElement.querySelector("#pointer-scene")!, coords: { clientX: 300, clientY: 200 } });
    await frame();
    await expect(dot(canvasElement).hidden).toBe(true);
    await expect(dot(canvasElement).style.translate).toBe("");
  },
};

// Only what a click would edit wears the dot (Bernardo, Dec 25, 2026): the page's own links and buttons keep their hand and
// its ground the browser's pointer. A link inside a block or a field is edited by a click, so the dot stays.
export const PageLinks: Story = {
  render: () => (
    <div data-edit-canvas="" style={{ display: "grid", gap: "var(--block-gap)", padding: "var(--col)" }}>
      <SiteNav />
      <IndexRow position={1} title="Casetext" href="/edit/work/casetext" />
      <div className="editor-block">
        <button type="button" className="editor-pick" aria-label="Text" tabIndex={-1} />
        <p><a href="#block">A link in a block</a></p>
      </div>
      <p contentEditable suppressContentEditableWarning><a href="#field">A link in a field</a></p>
      <p>Words that are no field</p>
    </div>
  ),
  play: async ({ canvas, canvasElement }) => {
    if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    const cursor = (element: Element) => getComputedStyle(element).cursor;
    const own = [...canvasElement.querySelectorAll(".site-nav a, .site-nav button, .index-row")];
    await expect(own.length).toBeGreaterThan(4);
    for (const element of own) await expect(cursor(element)).toBe("pointer");
    for (const name of ["A link in a block", "A link in a field"]) await expect(cursor(canvas.getByText(name))).toBe("none");
    // Nothing to edit: the bar's ground, the canvas itself, the block's wrapper (the gap between two blocks) and plain words.
    for (const ground of [canvasElement.querySelector(".site-nav")!, canvasElement.querySelector("[data-edit-canvas]")!, canvasElement.querySelector(".editor-block")!, canvas.getByText("Words that are no field")]) {
      await expect(cursor(ground)).toBe("auto");
    }
  },
};
