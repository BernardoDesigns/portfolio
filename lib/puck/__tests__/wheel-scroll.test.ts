import { describe, expect, it } from "vitest";
import { wheelScroll } from "../wheel-scroll";

// A page drawn in plain objects (no browser in these tests): body > box > inside, where the box may scroll by itself.
const page = (boxScrolls = false) => {
  const body = { parentElement: null };
  const box = { parentElement: body, scrollHeight: boxScrolls ? 400 : 100, clientHeight: 100, scrolls: boxScrolls };
  const inside = { parentElement: box, scrollHeight: 20, clientHeight: 20 };
  const view = { innerHeight: 800, getComputedStyle: (el: { scrolls?: boolean }) => ({ overflowY: el.scrolls ? "auto" : "visible" }) };
  return { canvas: { body, documentElement: {}, defaultView: view } as unknown as Document, inside: inside as unknown as EventTarget };
};
const wheel = (target: EventTarget, over: Partial<WheelEvent> = {}) =>
  ({ deltaX: 0, deltaY: 40, deltaMode: 0, ctrlKey: false, metaKey: false, defaultPrevented: false, target, ...over }) as WheelEvent;

describe("wheelScroll: which wheel events the editor scrolls the canvas page with, and how far", () => {
  it("takes a plain up or down wheel, in px, lines and pages", () => {
    const { canvas, inside } = page();
    expect(wheelScroll(wheel(inside), canvas)).toBe(40);
    expect(wheelScroll(wheel(inside, { deltaY: -3, deltaMode: 1 }), canvas)).toBe(-48);
    expect(wheelScroll(wheel(inside, { deltaY: 1, deltaMode: 2 }), canvas)).toBe(800);
  });

  it("leaves the browser a pinch, a sideways swipe, and a wheel something else already took", () => {
    const { canvas, inside } = page();
    expect(wheelScroll(wheel(inside, { ctrlKey: true }), canvas)).toBe(0);
    expect(wheelScroll(wheel(inside, { metaKey: true }), canvas)).toBe(0);
    expect(wheelScroll(wheel(inside, { deltaX: 60 }), canvas)).toBe(0);
    expect(wheelScroll(wheel(inside, { deltaY: 0 }), canvas)).toBe(0);
    expect(wheelScroll(wheel(inside, { defaultPrevented: true }), canvas)).toBe(0);
  });

  it("leaves a wheel over something in the page that scrolls up and down itself", () => {
    const { canvas, inside } = page(true);
    expect(wheelScroll(wheel(inside), canvas)).toBe(0);
  });
});
