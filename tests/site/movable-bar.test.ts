// @vitest-environment happy-dom
import { readFileSync } from "node:fs";
import path from "node:path";
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { FloatingBar } from "../../components/editor/FloatingBar";
import { START, keepSpot, nearest, readSpot, saveSpot, serverSpot, spotName, spotSnapshot, step, subscribeSpot } from "../../components/editor/spot";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const css = readFileSync(path.resolve(__dirname, "../../app/globals.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
// The body of the one rule whose selector is exactly this.
const rule = (selector: string) => {
  const at = css.indexOf(`\n${selector} {`);
  expect(at, selector).toBeGreaterThan(-1);
  return css.slice(css.indexOf("{", at) + 1, css.indexOf("}", at));
};

describe("spots", () => {
  beforeEach(() => localStorage.clear());

  it("starts at the bottom centre, and reads a missing or unreadable value as the start", () => {
    expect(spotName(START)).toBe("bottom centre");
    expect(readSpot()).toEqual(START);
    localStorage.setItem("editor-bar-spot", "middle nowhere");
    expect(readSpot()).toEqual(START);
    saveSpot({ row: "top", column: "right" });
    expect(readSpot()).toEqual({ row: "top", column: "right" });
  });

  it("still moves when storage throws, and only forgets", () => {
    const denied = () => {
      throw new Error("denied");
    };
    vi.stubGlobal("localStorage", { getItem: denied, setItem: denied });
    expect(() => saveSpot({ row: "top", column: "left" })).not.toThrow();
    expect(readSpot()).toEqual(START);
    // The bar's store keeps the spot in memory for this page, and tells the bar.
    const told = vi.fn();
    const stop = subscribeSpot(told);
    keepSpot({ row: "top", column: "right" });
    expect(told).toHaveBeenCalledTimes(1);
    expect(spotSnapshot()).toBe("top right");
    stop();
    vi.unstubAllGlobals();
    expect(serverSpot()).toBe("bottom centre");
    // Once a move lands in storage again, storage is the source again.
    keepSpot(START);
    expect(spotSnapshot()).toBe("bottom centre");
  });

  it("still moves when storage takes reads but refuses writes", () => {
    const stored = new Map<string, string>();
    vi.stubGlobal("localStorage", {
      getItem: (key: string) => stored.get(key) ?? null,
      setItem: () => {
        throw new Error("quota");
      },
    });
    keepSpot({ row: "top", column: "left" });
    expect(spotSnapshot()).toBe("top left");
    vi.unstubAllGlobals();
    keepSpot(START);
  });

  it("settles at the nearest spot by the bar's centre: the window's halves, the closest column centre, one column when narrow", () => {
    const view = { width: 1200, height: 800, margin: 48 };
    const at = (left: number, top: number, width = 400) => ({ left, top, width, height: 46 });
    expect(nearest(at(48, 16), view, START, false)).toEqual({ row: "top", column: "left" });
    expect(nearest(at(400, 380), view, START, false)).toEqual({ row: "bottom", column: "centre" });
    expect(nearest(at(752, 16), view, START, false)).toEqual({ row: "top", column: "right" });
    // A bar wider than a third, held hard left at 768, still reaches the left spot.
    expect(nearest(at(0, 0, 560), { width: 768, height: 1024, margin: 31 }, START, false)).toEqual({ row: "top", column: "left" });
    expect(nearest(at(208, 0, 560), { width: 768, height: 1024, margin: 31 }, START, false)).toEqual({ row: "top", column: "right" });
    expect(nearest(at(0, 0, 359), { width: 375, height: 800, margin: 8 }, { row: "bottom", column: "right" }, true)).toEqual({ row: "top", column: "right" });
  });

  it("steps a spot at a time by arrow key, and does nothing at an edge, or across when narrow", () => {
    expect(step(START, "ArrowUp", false)).toEqual({ row: "top", column: "centre" });
    expect(step(START, "ArrowLeft", false)).toEqual({ row: "bottom", column: "left" });
    expect(step({ row: "bottom", column: "left" }, "ArrowLeft", false)).toBeNull();
    expect(step(START, "ArrowDown", false)).toBeNull();
    expect(step({ row: "top", column: "right" }, "ArrowRight", false)).toBeNull();
    expect(step(START, "ArrowRight", true)).toBeNull();
    expect(step(START, "ArrowUp", true)).toEqual({ row: "top", column: "centre" });
    expect(step(START, "Enter", false)).toBeNull();
  });
});

describe("the bar's stylesheet", () => {
  it("places the bar by its spot, bottom centre to start, and draws it at an offset that glides over the pour", () => {
    const wrap = rule(".editor-bar-wrap");
    expect(wrap).toMatch(/bottom: 16px;/);
    expect(wrap).not.toMatch(/top: 16px;/);
    expect(wrap).toMatch(/translate: var\(--drag-x, 0px\) var\(--drag-y, 0px\);/);
    expect(wrap).toMatch(/transition: translate var\(--duration-pour\) var\(--ease-pour\);/);
    expect(rule('.editor-bar-wrap[data-row="top"]')).toMatch(/top: 16px;\s*bottom: auto;/);
    expect(rule('.editor-bar-wrap[data-column="left"]')).toMatch(/margin-inline: 0 auto;/);
    expect(rule('.editor-bar-wrap[data-column="right"]')).toMatch(/margin-inline: auto 0;/);
    expect(rule(".editor-bar-wrap[data-dragging]")).toMatch(/transition: none;/);
  });

  it("gives the grip 44px, a 1px rule, grab at rest and grabbing while held", () => {
    expect(rule(".editor-btn")).toMatch(/min-width: 44px;\s*min-height: 44px;/);
    const grip = rule(".editor-grip");
    expect(grip).toMatch(/border-right-color: var\(--ground\);/);
    expect(grip).toMatch(/cursor: grab;/);
    expect(grip).toMatch(/touch-action: none;/);
    expect(css).toMatch(/\.editor-grip:active,\s*\.editor-bar-wrap\[data-dragging\] \.editor-grip\s*{\s*cursor: grabbing;/);
  });

  it("opens the bar's layers above it at a bottom spot, lines them up at a left spot, and scrolls a tall one", () => {
    expect(rule('.editor-bar-wrap[data-row="bottom"] .editor-layer')).toMatch(/top: auto;\s*bottom: calc\(100% \+ 8px\);/);
    expect(css).toMatch(/@media \(min-width: 768px\) {\s*\.editor-bar-wrap\[data-column="left"\] \.editor-layer\s*{\s*right: auto;\s*left: 0;/);
    expect(rule(".editor-bar-wrap .editor-layer")).toMatch(/max-height: calc\(100svh - 100% - 40px\);\s*overflow-y: auto;/);
    // The page menu stays under Page only at the centre, and at every spot under 768px.
    expect(css).not.toMatch(/\n\.editor-bar ~ \.editor-menu \{/);
    expect(css).toMatch(/@media \(max-width: 767px\) {\s*\.editor-bar-wrap\[data-column\] \.editor-bar ~ \.editor-menu\s*{\s*right: auto;/);
  });
});

describe("the grip", () => {
  let box: HTMLDivElement;
  let root: ReturnType<typeof createRoot>;
  const onDone = vi.fn();
  const onExit = vi.fn();
  const grip = () => box.querySelector<HTMLButtonElement>(".editor-grip")!;
  const wrap = () => box.querySelector<HTMLElement>(".editor-bar-wrap")!;
  const key = (name: string) => act(() => void grip().dispatchEvent(new KeyboardEvent("keydown", { key: name, bubbles: true })));

  beforeEach(() => {
    localStorage.clear();
    vi.stubGlobal("ResizeObserver", class { observe() {} disconnect() {} });
    vi.stubGlobal("matchMedia", (query: string) => ({ matches: query.includes("min-width: 768px"), addEventListener() {}, removeEventListener() {} }));
    box = document.body.appendChild(document.createElement("div"));
    root = createRoot(box);
  });
  afterEach(() => {
    act(() => root.unmount());
    box.remove();
    vi.unstubAllGlobals();
    onDone.mockReset();
    onExit.mockReset();
  });
  const render = () => act(() => root.render(createElement(FloatingBar, { mode: "block", onAction: () => {}, onDone, onExit })));

  it("leads the bar as its first Tab stop, named for the spot, and opens at the kept spot", () => {
    saveSpot({ row: "top", column: "left" });
    render();
    expect(box.querySelector(".editor-bar button")).toBe(grip());
    expect(grip().getAttribute("aria-label")).toBe("Move bar, top left");
    expect(wrap().dataset.row).toBe("top");
    expect(wrap().dataset.column).toBe("left");
  });

  it("moves a spot per arrow key, keeps focus, saves the spot and says it once, and does nothing at an edge", () => {
    render();
    const said = () => box.querySelector('[aria-live="polite"]')!.textContent;
    act(() => grip().focus());
    key("ArrowRight");
    expect(wrap().dataset.column).toBe("right");
    expect(said()).toBe("Bar moved to bottom right");
    expect(grip().getAttribute("aria-label")).toBe("Move bar, bottom right");
    expect(document.activeElement).toBe(grip());
    expect(readSpot()).toEqual({ row: "bottom", column: "right" });
    key("ArrowUp");
    expect(said()).toBe("Bar moved to top right");
    key("ArrowUp");
    expect(said()).toBe("Bar moved to top right");
    expect(wrap().dataset.row).toBe("top");
    // Back down and up again: the same words, said again.
    key("ArrowDown");
    key("ArrowDown");
    key("ArrowUp");
    expect(said()).toBe("Bar moved to top right");
    // A drag back down says nothing, so the next key move repeats the last words: still said.
    act(() => keepSpot({ row: "bottom", column: "right" }));
    key("ArrowUp");
    expect(said()).toBe("Bar moved to top right ");
    // Esc with no drag keeps the contract: block mode's Esc is Done.
    key("Escape");
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it("puts a drag back on Esc, and that Esc runs nothing else", () => {
    render();
    const pointer = (type: string, x: number, y: number) =>
      act(() => void grip().dispatchEvent(new PointerEvent(type, { bubbles: true, button: 0, pointerId: 1, clientX: x, clientY: y })));
    grip().setPointerCapture = () => {};
    grip().hasPointerCapture = () => false;
    pointer("pointerdown", 100, 700);
    pointer("pointermove", 100, 200);
    expect(wrap().dataset.dragging).toBe("");
    act(() => void document.body.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })));
    key("Escape");
    expect(onDone).toHaveBeenCalledTimes(1);
    expect(wrap().dataset.dragging).toBeUndefined();
    expect(wrap().style.getPropertyValue("--drag-y")).toBe("0px");
    expect(readSpot()).toEqual(START);
  });

  it("tells a screen reader how to move it", () => {
    render();
    expect(document.getElementById(grip().getAttribute("aria-describedby")!)?.textContent).toBe("Drag, or use the arrow keys");
  });

  it("leaves the bar where it is on a press that moves under 4px", () => {
    render();
    grip().setPointerCapture = () => {};
    grip().hasPointerCapture = () => false;
    const pointer = (type: string, x: number, y: number) =>
      act(() => void grip().dispatchEvent(new PointerEvent(type, { bubbles: true, button: 0, pointerId: 1, clientX: x, clientY: y })));
    pointer("pointerdown", 100, 700);
    pointer("pointermove", 102, 702);
    pointer("pointerup", 102, 702);
    expect(wrap().dataset.dragging).toBeUndefined();
    expect(wrap().dataset.row).toBe("bottom");
    expect(localStorage.getItem("editor-bar-spot")).toBeNull();
  });
});
