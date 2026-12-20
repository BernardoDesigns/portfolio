// @vitest-environment happy-dom
import { readFileSync } from "node:fs";
import path from "node:path";
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { StatusChip } from "../../components/editor/PointerMenu";
import { LIFT, LIFT_MAX, liftFor } from "../../components/editor/viewport";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const css = readFileSync(path.resolve(__dirname, "../../app/globals.css"), "utf8");

describe("how far to lift", () => {
  const whole = { offsetTop: 0, height: 800, scale: 1 };
  it("is nothing while the window ends where the view does", () => {
    expect(liftFor(800, whole)).toBe(0);
    expect(liftFor(800.4, whole)).toBe(0);
  });
  it("is what lies under the view, to the pixel, wherever the view sits in the window", () => {
    expect(liftFor(859.6, whole)).toBe(60);
    expect(liftFor(900, { offsetTop: 40, height: 800, scale: 1 })).toBe(60);
  });
  it("is nothing for a keyboard, so the chip never rides up over what is being typed, and nothing while pinched in", () => {
    expect(liftFor(800 + LIFT_MAX, whole)).toBe(LIFT_MAX);
    expect(liftFor(800 + LIFT_MAX + 1, whole)).toBe(0);
    expect(liftFor(860, { ...whole, scale: 2 })).toBe(0);
    expect(liftFor(700, whole)).toBe(0);
  });
});

describe("the status chip", () => {
  let host: HTMLElement;
  let root: Root;
  // The view the browser reports, and the window the chip hangs from, as the test sets them.
  const view = Object.assign(new EventTarget(), { offsetTop: 0, height: 800, scale: 1 });
  let layout = 800;
  const frames: FrameRequestCallback[] = [];
  const flush = () => act(() => frames.splice(0).forEach((frame) => frame(0)));

  beforeEach(() => {
    layout = 800;
    view.height = 800;
    vi.stubGlobal("visualViewport", view);
    Object.defineProperty(window, "visualViewport", { value: view, configurable: true });
    vi.stubGlobal("requestAnimationFrame", (frame: FrameRequestCallback) => frames.push(frame));
    vi.stubGlobal("cancelAnimationFrame", () => {});
    host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
    act(() => root.render(createElement(StatusChip, { status: "live", onAction: () => {} })));
    const wrap = host.querySelector<HTMLElement>(".editor-chip-wrap")!;
    // No layout here: the chip's box is its window's end less its distance from the bottom, as a browser lays it out.
    const bottom = () => 16 + (parseFloat(wrap.style.getPropertyValue(LIFT)) || 0);
    wrap.getBoundingClientRect = () => ({ bottom: layout - bottom() }) as DOMRect;
    const real = window.getComputedStyle.bind(window);
    vi.spyOn(window, "getComputedStyle").mockImplementation((element, pseudo) => (element === wrap ? ({ bottom: `${bottom()}px` } as CSSStyleDeclaration) : real(element, pseudo)));
  });
  afterEach(() => {
    act(() => root.unmount());
    host.remove();
    frames.length = 0;
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });
  const lift = () => host.querySelector<HTMLElement>(".editor-chip-wrap")!.style.getPropertyValue(LIFT);

  it("sets no lift while its window is the view", () => {
    flush();
    expect(lift()).toBe("");
  });

  it("lifts by what is under the view when the view changes, holds there, and lets go when the window is whole again", () => {
    flush();
    layout = 860;
    view.dispatchEvent(new Event("resize"));
    flush();
    expect(lift()).toBe("60px");
    // Measured again with the lift on: the same answer, not twice it.
    window.dispatchEvent(new Event("scroll"));
    flush();
    expect(lift()).toBe("60px");
    layout = 800;
    window.dispatchEvent(new Event("scroll"));
    flush();
    expect(lift()).toBe("");
  });

  it("stays behind a keyboard", () => {
    view.height = 460;
    view.dispatchEvent(new Event("resize"));
    flush();
    expect(lift()).toBe("");
  });

  it("measures again after focus leaves a field, since the keyboard's going says nothing", () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    flush();
    layout = 860;
    document.dispatchEvent(new Event("focusout"));
    expect(frames).toHaveLength(0);
    vi.advanceTimersByTime(100);
    flush();
    expect(lift()).toBe("60px");
    vi.useRealTimers();
  });

  it("reads the lift in the one rule that parks it", () => {
    expect(css).toContain("bottom: calc(16px + env(safe-area-inset-bottom) + var(--editor-lift, 0px));");
    expect(css.match(/--editor-lift/g)).toHaveLength(2);
  });
});
