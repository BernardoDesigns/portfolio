import { useEffect, useRef, useState } from "react";
import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect } from "storybook/test";
import { CaseStudyHeader } from "@/components/blocks/CaseStudyHeader";
import { Quote } from "@/components/blocks/Quote";
import { AddBlockLine } from "@/components/editor/AddBlockLine";
import { BlockFrame } from "@/components/editor/BlockFrame";
import { PointerDot, pointFromEvent, yieldsTo, type Point } from "@/components/editor/PointerDot";
import { renderRichText } from "@/lib/puck/rich-text";
import { caseStudyFrame } from "./frame";
import { sampleHeader, sampleQuote } from "./fixtures";

const { title, client, role, year, summary, cover } = sampleHeader;

// The canvas the cms marks with data-edit-canvas: the header and a quote, each in the editor's block wrapper. `over` puts
// the edit outline on the quote or on the header wall, with the dot on it; `follow` makes the dot ride the real pointer.
function Scene({ point, over, follow, field }: { point: Point | null; over?: "quote" | "wall"; follow?: boolean; field?: boolean }) {
  const [at, setAt] = useState(point);
  const scene = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (over === "wall") scene.current!.querySelector("h1")!.setAttribute("data-edit-hover", "");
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
      <div className="editor-block" data-edit-hover={over === "quote" ? "" : undefined}>
        <Quote {...sampleQuote} />
      </div>
      {field && <p contentEditable suppressContentEditableWarning tabIndex={0} aria-label="Open field" style={{ marginInline: "var(--col)" }}>Text being typed</p>}
      <PointerDot point={at} />
    </div>
  );
}

const idle = { onSelect() {}, onResize() {}, onMove() {}, onDragStart() {}, onDrag() {}, onDragEnd() {} };
const SPOTS = { page: "h1", quote: "blockquote", field: "[aria-label='Open field']", add: ".editor-add-btn", handle: ".editor-handle" };

// The canvas with the quote selected (it wears the frame, with its "+" open under it) and an open field below. The dot
// is as quiet as yieldsTo says for what is under it: `over` puts it on one spot, `follow` rides the real pointer.
function YieldScene({ over, follow }: { over?: keyof typeof SPOTS; follow?: boolean }) {
  const [at, setAt] = useState<Point | null>(null);
  const [quiet, setQuiet] = useState(false);
  const scene = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!over) return;
    if (over === "field") scene.current!.querySelector<HTMLElement>(SPOTS.field)!.focus();
    // Put again each time the scene resizes, as fonts and images settle above the spot. Under 768px the frame stacks and
    // drops its handle once it has measured, so the spot can go: then the dot hides.
    const place = () => {
      const spot = scene.current?.querySelector(SPOTS[over]);
      if (!spot) return setAt(null);
      const box = spot.getBoundingClientRect();
      setAt({ x: box.left + box.width / 2, y: box.top + box.height / 2 });
      setQuiet(yieldsTo(spot));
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
      onPointerMove={
        follow
          ? (event) => {
              setAt(pointFromEvent(event.nativeEvent));
              setQuiet(yieldsTo(event.target as Element));
            }
          : undefined
      }
      onPointerLeave={follow ? () => setAt(null) : undefined}
    >
      <div className="editor-block">
        <CaseStudyHeader title={title} client={client} role={role} year={year} summary={renderRichText(summary)} cover={cover} />
      </div>
      <BlockFrame {...idle} selected label="Quote" after={<AddBlockLine onAdd={() => {}} open={over === "add"} />}>
        <Quote {...sampleQuote} />
      </BlockFrame>
      <div className="editor-block">
        <p contentEditable suppressContentEditableWarning tabIndex={0} aria-label="Open field" style={{ marginInline: "var(--col)" }}>
          Text being typed
        </p>
      </div>
      <PointerDot point={at} quiet={quiet} />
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
// Waits out the scene's effects and the 320ms fade, so the dot and the outline are where they rest.
const settled = () => new Promise((done) => setTimeout(done, 400));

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
    await settled();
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
  render: (args) => <Scene point={args.point} over="quote" />,
  play: async ({ canvasElement }) => {
    const style = getComputedStyle(canvasElement.querySelector("[data-edit-hover]")!);
    await expect([style.outlineStyle, style.outlineWidth]).toEqual(["dashed", "1px"]);
    await expect(style.outlineOffset).toBe("4px");
  },
};

// On the Ink header wall the outline is Poured grey and drawn on the wall's outermost pixel, clear of the type.
export const HoverOnTheHeaderWall: Story = {
  render: (args) => <Scene point={args.point} over="wall" />,
  play: async ({ canvasElement }) => {
    await settled();
    const wall = canvasElement.querySelector("h1")!;
    const style = getComputedStyle(wall);
    await expect([style.outlineStyle, style.outlineWidth, style.outlineOffset]).toEqual(["dashed", "1px", "-1px"]);
    await expect(style.outlineColor).toBe(style.color);
  },
};

// A null point hides the dot at once: the pointer left the canvas or a key was pressed. Where the real cursor takes over, it is quiet instead (Yield).
export const Hidden: Story = {
  args: { point: null },
  play: async ({ canvasElement }) => {
    await expect(dot(canvasElement).hidden).toBe(true);
    await expect(getComputedStyle(dot(canvasElement)).display).toBe("none");
  },
};

// An open field keeps the normal cursor, with no dot; the rest of the canvas has none.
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

// Yields where the real cursor takes over: the dot is quiet and faded, and the spot keeps its own cursor.
const yields = (over: keyof typeof SPOTS, cursor: string): Story => ({
  args: { point: null },
  render: () => <YieldScene over={over} />,
  play: async ({ canvasElement }) => {
    await settled();
    const spot = canvasElement.querySelector(SPOTS[over]);
    if (!spot) return expect(dot(canvasElement).hidden).toBe(true);
    await expect(dot(canvasElement).hidden).toBe(false);
    await expect(dot(canvasElement).dataset.quiet).toBe("true");
    await expect(getComputedStyle(dot(canvasElement)).opacity).toBe("0");
    await expect(getComputedStyle(canvasElement.querySelector(SPOTS[over])!).cursor).toBe(cursor);
  },
});

// Follow a real mouse onto the selected quote, its handle, the "+" and the open field: the dot fades and the real cursor
// shows; back on the page it fades in on the pointer.
export const Yield: Story = {
  args: { point: null },
  render: () => <YieldScene follow />,
};

// On the open page the dot shows and the real cursor is hidden, with the quote selected below.
export const YieldOpenPage: Story = {
  args: { point: null },
  render: () => <YieldScene over="page" />,
  play: async ({ canvasElement }) => {
    await settled();
    await expect(dot(canvasElement).dataset.quiet).toBeUndefined();
    await expect(getComputedStyle(dot(canvasElement)).opacity).toBe("1");
    await expect(getComputedStyle(canvasElement.querySelector("h1")!).cursor).toBe("none");
  },
};

export const YieldOverSelected = yields("quote", "auto");
export const YieldOverField = yields("field", "auto");
export const YieldOverAdd = yields("add", "pointer");
export const YieldOverHandle = yields("handle", "grab");

// The fade is the dot's one transition, and it is on only when motion is welcome: with Reduce motion on, the dot goes at once.
export const YieldReducedMotion: Story = {
  ...yields("quote", "auto"),
  play: async ({ canvasElement }) => {
    await expect(dot(canvasElement).dataset.quiet).toBe("true");
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    await expect(getComputedStyle(dot(canvasElement)).transitionDuration).toBe(reduced ? "0s" : "0.32s");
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
