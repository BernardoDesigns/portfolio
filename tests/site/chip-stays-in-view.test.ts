// @vitest-environment happy-dom
import { readFileSync } from "node:fs";
import path from "node:path";
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { StatusChip } from "../../components/editor/PointerMenu";
import { CALLOUT, isTypedIn, sizeChanged, LIFT, LIFT_MAX, liftFor, pagePlace, selectionAnchor, spanFor, TOUCH, touchAnchor, TYPED, TYPING } from "../../components/editor/viewport";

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
    expect(css).toContain("bottom: calc(16px + env(safe-area-inset-bottom) + var(--editor-lift, 0px) + var(--editor-bar, 0px));");
    // Set once, read where the chip is parked, and read once more for how tall the slip list above it may grow.
    expect(css).toContain("max-height: calc(100dvh - 32px - env(safe-area-inset-bottom) - var(--editor-lift, 0px) - var(--editor-bar, 0px));");
    expect(css.match(/--editor-lift/g)).toHaveLength(3);
  });

  // Bernardo, Dec 29, 2026: iOS's own bar (arrows and a tick) floated over the chip while a field had focus.
  it("parks clear of the phone's own bar while a field is typed in by touch", () => {
    // Bernardo, Jan 2, 2027: the bar stayed after the typing ended, so the chip stays clear of it once a field was typed in.
    expect(css).toMatch(/:root:is\(\[data-touch-typing\], \[data-touch-typed\]\) \.editor-chip-wrap \{\s*--editor-bar: 72px;\s*\}/);
    expect([TOUCH, TYPING, TYPED]).toEqual(["(pointer: coarse)", "data-touch-typing", "data-touch-typed"]);
    expect(readFileSync("components/editor/viewport.ts", "utf8")).toContain('if (typing) root.setAttribute(TYPED, "");');
    // The chip itself watches, so home and photography are covered as a case study is.
    expect(readFileSync("components/editor/PointerMenu.tsx", "utf8")).toContain("useTouchTyping(canvas);");
    const field = (html: string) => Object.assign(document.createElement("div"), { innerHTML: html }).firstElementChild!;
    for (const html of ['<input>', '<input type="text">', '<input type="url">', '<textarea></textarea>', '<select></select>', '<div contenteditable="true"></div>']) expect(isTypedIn(field(html)), html).toBe(true);
    expect(isTypedIn(field('<div contenteditable="true"><p><b>x</b></p></div>').querySelector("b")), "inside text being edited").toBe(true);
    for (const html of ['<button></button>', '<input type="checkbox">', '<input type="file">', '<input type="range">', '<a href="/"></a>', '<div></div>']) expect(isTypedIn(field(html)), html).toBe(false);
    expect(isTypedIn(null)).toBe(false);
  });

  it("knows the part of the window in view: all of it, or what a keyboard leaves", () => {
    expect(spanFor(800, null)).toEqual({ roof: 0, floor: 800 });
    expect(spanFor(800, { offsetTop: 0, height: 800, scale: 1 })).toEqual({ roof: 0, floor: 800 });
    // A keyboard over the window's foot, and the view pushed down the window by it.
    expect(spanFor(800, { offsetTop: 0, height: 460, scale: 1 })).toEqual({ roof: 0, floor: 460 });
    expect(spanFor(800, { offsetTop: 120, height: 460, scale: 1 })).toEqual({ roof: 120, floor: 580 });
    expect(spanFor(800, { offsetTop: 500, height: 460, scale: 1 }), "never past the window").toEqual({ roof: 500, floor: 800 });
    expect(spanFor(800, { offsetTop: 100, height: 300, scale: 2 }), "pinched in, the whole window counts").toEqual({ roof: 0, floor: 800 });
  });

  it("tells a keyboard from a pan: only another height is a change", () => {
    expect(sizeChanged(NaN, 460), "a first look").toBe(true);
    expect(sizeChanged(800, 460), "the keyboard came").toBe(true);
    expect(sizeChanged(460, 800), "and went").toBe(true);
    expect(sizeChanged(460, 460)).toBe(false);
    expect(sizeChanged(460.3, 459.6), "a pixel of drift while the view pans").toBe(false);
    const chrome = readFileSync("lib/puck/chrome.tsx", "utf8");
    expect(chrome, "the docked tools give way for a caret move or a keyboard, nothing else").toMatch(/const resized = sizeChanged\(seen, height\);\s*seen = height;\s*if \(at\.docked && \(moved \|\| resized\)\) \{/);
  });

  it("lays the tools on the page while a phone's keyboard is up, and counts their place from the page's corner", () => {
    // Pinned to the window, a place in the window is the place. On the page, the page's own scroll is added.
    expect(pagePlace("fixed", { scrollX: 4, scrollY: 90 })).toEqual([0, 0]);
    expect(pagePlace("absolute", { scrollX: 4, scrollY: 90 })).toEqual([4, 90]);
    expect(css).toMatch(/:root\[data-touch-typing\] \.editor-pointer \{\s*position: absolute;/);
    expect(css).toMatch(/\n\.editor-pointer \{[^}]*position: fixed;/);
  });

  // Bernardo, Jan 2, 2027: his phone's Cut, Copy, Paste bar, which hangs beside the selected words, lay over the tools.
  it("takes the tools from the side of words selected by touch: to the top of the view, or its foot", () => {
    const span = { roof: 100, floor: 460 };
    expect(selectionAnchor(300, 64, span)).toEqual({ top: 100, height: 0, docked: true, at: "roof" });
    // Room at the top for the tools and for the phone's bar over the words, or the foot.
    expect(CALLOUT).toBe(56);
    expect(selectionAnchor(220, 64, span), "just room at the top").toMatchObject({ top: 100, at: "roof" });
    expect(selectionAnchor(219, 64, span), "words near the top: the foot").toEqual({ top: 460, height: 0, docked: true, at: "floor" });
    expect(readFileSync("components/editor/viewport.ts", "utf8"), "the mark outlives a chip drawn again").not.toContain("root.removeAttribute(TYPED)");
    const chrome = readFileSync("lib/puck/chrome.tsx", "utf8");
    expect(chrome).toContain("selectionAnchor(picked + top, MENU_ROOM, { roof, floor })");
    expect(chrome, "a tap outside ends the phone's typing session").toMatch(/canvas\?\.getSelection\(\)\?\.removeAllRanges\(\);\s*endTouchTyping\(canvas\);/);
  });

  it("never puts the tools of text typed in by touch over that text", () => {
    const span = { roof: 0, floor: 460 };
    expect(touchAnchor(200, 300, 64, span), "room over it").toEqual({ top: 200, height: 100, docked: false });
    expect(touchAnchor(20, 300, 64, span), "room under it").toEqual({ top: 20, height: 280, docked: false });
    // A long block with the keyboard up: no room over or under it in view, so the tools dock at the top of the view.
    expect(touchAnchor(20, 900, 64, span)).toEqual({ top: 0, height: 0, docked: true });
    expect(touchAnchor(-300, 560, 64, { roof: 120, floor: 580 })).toEqual({ top: 120, height: 0, docked: true });
  });
});
