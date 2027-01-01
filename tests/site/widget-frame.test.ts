// @vitest-environment happy-dom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { WidgetFrame } from "../../components/blocks/WidgetFrame";
import { widgetOf } from "../../lib/content/widgets";
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const ADDRESS = "https://ask-the-map.bernardodesigns.com/map/embed";
const map = widgetOf(ADDRESS)!;

// The browser's "is it on screen" watcher, by hand: a test says when the widget's space comes into view.
let comeIntoView = () => {};
class Watcher {
  constructor(private seen: (entries: { isIntersecting: boolean }[]) => void) {
    comeIntoView = () => this.seen([{ isIntersecting: true }]);
  }
  observe() {}
  disconnect() {}
}

let mounted: { unmount: () => void; box: HTMLElement } | null = null;
beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("IntersectionObserver", Watcher);
  // Nothing is fetched: the frame's window is stood in for below.
  Object.assign((window as unknown as { happyDOM: { settings: object } }).happyDOM.settings, { disableIframePageLoading: true, handleDisabledFileLoadingAsSuccess: true });
  document.documentElement.setAttribute("data-theme", "dark");
});
afterEach(() => {
  act(() => mounted?.unmount());
  mounted?.box.remove();
  mounted = null;
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

/** The widget, mounted, with a window of its own to post from and be posted to. */
function mount() {
  const box = document.createElement("div");
  document.body.append(box);
  const tree = createRoot(box);
  act(() => tree.render(createElement(WidgetFrame, { widget: map, title: "Ask the map" })));
  mounted = { unmount: () => tree.unmount(), box };
  const frame = box.querySelector("iframe")!;
  const inside = { postMessage: vi.fn() };
  Object.defineProperty(frame, "contentWindow", { configurable: true, get: () => inside });
  return { box, frame, inside, space: box.querySelector<HTMLElement>(".widget-box")! };
}

/** A message arriving at the page, from a window. */
function post(source: unknown, data: unknown) {
  const event = new MessageEvent("message", { data });
  Object.defineProperty(event, "source", { get: () => source });
  act(() => void window.dispatchEvent(event));
}

const height = (space: HTMLElement) => space.style.getPropertyValue("--widget-height");

describe("a widget's frame", () => {
  it("is locked to scripts alone, named, loaded late, with the page's theme in its address", () => {
    const { frame, space } = mount();
    expect(frame.getAttribute("sandbox")).toBe("allow-scripts");
    expect(frame.hasAttribute("allow")).toBe(false);
    expect(frame.hasAttribute("allowfullscreen")).toBe(false);
    expect(frame.getAttribute("src")).toBe(`${ADDRESS}?theme=dark`);
    expect(frame.getAttribute("title")).toBe("Ask the map");
    expect(frame.getAttribute("loading")).toBe("lazy");
    // No shape and no height of its own until the widget says: the stylesheet holds the space.
    expect(space.getAttribute("data-widget")).toBe("");
    expect(space.hasAttribute("style")).toBe(false);
    expect(space.hasAttribute("data-resize-height")).toBe(false);
  });

  it("sends the theme when the widget is ready and on every change, to the same frame", async () => {
    const { frame, inside, box } = mount();
    // Not before it is ready: there is nobody listening yet.
    await setTheme("light");
    expect(inside.postMessage).not.toHaveBeenCalled();
    post(inside, { type: "ask-the-map:ready" });
    expect(inside.postMessage).toHaveBeenLastCalledWith({ type: "ask-the-map:theme", theme: "light" }, "*");
    await setTheme("dark");
    expect(inside.postMessage).toHaveBeenLastCalledWith({ type: "ask-the-map:theme", theme: "dark" }, "*");
    expect(inside.postMessage).toHaveBeenCalledTimes(2);
    // The frame was never loaded again: same element, same address as when it was made.
    expect(box.querySelector("iframe")).toBe(frame);
    expect(frame.getAttribute("src")).toBe(`${ADDRESS}?theme=dark`);
  });

  it("takes its height from the widget, kept in range", () => {
    const { inside, space } = mount();
    post(inside, { type: "ask-the-map:height", height: 812.4 });
    expect(height(space)).toBe("813px");
    post(inside, { type: "ask-the-map:height", height: 2 });
    expect(height(space)).toBe("160px");
    post(inside, { type: "ask-the-map:height", height: 1e7 });
    expect(height(space)).toBe("4000px");
  });

  it("ignores a ready, theme or height message from any other window", async () => {
    const { inside, space } = mount();
    const stranger = { postMessage: vi.fn() };
    for (const source of [stranger, window, null]) {
      post(source, { type: "ask-the-map:ready" });
      post(source, { type: "ask-the-map:height", height: 900 });
      post(source, { type: "ask-the-map:theme", theme: "light" });
    }
    expect(height(space)).toBe("");
    expect(inside.postMessage).not.toHaveBeenCalled();
    expect(stranger.postMessage).not.toHaveBeenCalled();
        // A stranger's "ready" didn't count: a theme change still tells the widget nothing.
    await setTheme("light");
    expect(inside.postMessage).not.toHaveBeenCalled();
    // And the frame's own window saying something else changes nothing either.
    post(inside, { type: "ask-the-map:height", height: "900" });
    post(inside, { type: "something-else" });
    expect(height(space)).toBe("");
  });

  it("shows a plain link in its place when the widget never says it is ready", () => {
    const { box } = mount();
    // Off screen, the wait hasn't started.
    act(() => void vi.advanceTimersByTime(60_000));
    expect(box.querySelector("iframe")).not.toBeNull();
    act(() => comeIntoView());
    act(() => void vi.advanceTimersByTime(7_999));
    expect(box.querySelector("iframe")).not.toBeNull();
    act(() => void vi.advanceTimersByTime(1));
    expect(box.querySelector("iframe")).toBeNull();
    expect(box.querySelector(".widget-box")!.getAttribute("data-widget")).toBe("link");
    const link = box.querySelector("a")!;
    expect([link.getAttribute("href"), link.getAttribute("target"), link.getAttribute("rel"), link.textContent]).toEqual([ADDRESS, "_blank", "noreferrer", "Open Ask the map in a new tab"]);
  });

  it("says it is loading, by the widget's name, until the widget says it is ready, and to no other window's word", () => {
    const { box, inside } = mount();
    const line = () => box.querySelector(".widget-wait");
    expect(line()!.textContent).toBe("Loading Ask the map");
    expect(line()!.getAttribute("role")).toBe("status");
    post(window, { type: "ask-the-map:ready" });
    expect(line()).not.toBeNull();
    post(inside, { type: "ask-the-map:height", height: 400 });
    expect(line()).not.toBeNull();
    post(inside, { type: "ask-the-map:ready" });
    expect(line()).toBeNull();
    expect(box.querySelector("iframe")).not.toBeNull();
  });

  it("drops the loading line with the frame when the widget can't run", () => {
    const { box } = mount();
    act(() => comeIntoView());
    act(() => void vi.advanceTimersByTime(8_000));
    expect(box.querySelector(".widget-wait")).toBeNull();
    expect(box.querySelector("a")).not.toBeNull();
  });

  it("keeps the frame once the widget has said it is ready", () => {
    const { box, inside } = mount();
    act(() => comeIntoView());
    act(() => void vi.advanceTimersByTime(5_000));
    post(inside, { type: "ask-the-map:ready" });
    act(() => void vi.advanceTimersByTime(60_000));
    expect(box.querySelector("iframe")).not.toBeNull();
    expect(box.querySelector("a")).toBeNull();
  });
});

/** A theme change, and the turn it takes the page's theme watcher (a MutationObserver) to report it. */
const setTheme = (theme: "light" | "dark") =>
  act(async () => {
    document.documentElement.setAttribute("data-theme", theme);
    await Promise.resolve();
    await vi.advanceTimersByTimeAsync(0);
  });
