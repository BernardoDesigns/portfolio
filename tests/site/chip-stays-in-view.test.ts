// @vitest-environment happy-dom
import { readFileSync } from "node:fs";
import path from "node:path";
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { StatusChip } from "../../components/editor/PointerMenu";
import { isIOS, withoutFocusZoom } from "../../components/editor/viewport";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const css = readFileSync(path.resolve(__dirname, "../../app/globals.css"), "utf8");
const PAGE = "width=device-width, initial-scale=1";
const IPHONE = { userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 26_2 like Mac OS X) AppleWebKit/605.1.15", platform: "iPhone", maxTouchPoints: 5 };
const IPAD = { userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15", platform: "MacIntel", maxTouchPoints: 5 };
const MAC = { ...IPAD, maxTouchPoints: 0 };
const ANDROID = { userAgent: "Mozilla/5.0 (Linux; Android 16; Pixel 10) AppleWebKit/537.36 Chrome/140.0 Mobile", platform: "Linux armv81", maxTouchPoints: 5 };

describe("which devices zoom on focus", () => {
  it("is an iPhone and an iPad, and no Mac or Android phone", () => {
    expect([IPHONE, IPAD, MAC, ANDROID].map(isIOS)).toEqual([true, true, false, false]);
  });
});

describe("the viewport without the zoom on focus", () => {
  it("adds a maximum scale of 1, once, and never takes a pinch away by name", () => {
    expect(withoutFocusZoom(PAGE)).toBe(`${PAGE}, maximum-scale=1`);
    expect(withoutFocusZoom(withoutFocusZoom(PAGE))).toBe(`${PAGE}, maximum-scale=1`);
    expect(withoutFocusZoom("")).toBe("maximum-scale=1");
    expect(withoutFocusZoom(PAGE)).not.toMatch(/user-scalable/);
  });
  it("leaves a page that sets its own maximum alone", () => {
    expect(withoutFocusZoom(`${PAGE}, maximum-scale=5`)).toBe(`${PAGE}, maximum-scale=5`);
  });
});

describe("the status chip", () => {
  let host: HTMLElement;
  let root: Root;
  let meta: HTMLMetaElement;
  const on = (device: typeof IPHONE) => {
    for (const [key, value] of Object.entries(device)) vi.spyOn(navigator, key as keyof typeof IPHONE, "get").mockReturnValue(value as never);
  };
  const mount = () => act(() => root.render(createElement(StatusChip, { status: "live", onAction: () => {} })));

  beforeEach(() => {
    meta = document.createElement("meta");
    meta.name = "viewport";
    meta.content = PAGE;
    document.head.append(meta);
    host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
  });
  afterEach(() => {
    act(() => root.unmount());
    host.remove();
    meta.remove();
    vi.restoreAllMocks();
  });

  it("turns the zoom on focus off on an iPhone while it is on the page, and gives the page its viewport back after", () => {
    on(IPHONE);
    mount();
    expect(meta.content).toBe(`${PAGE}, maximum-scale=1`);
    act(() => root.unmount());
    expect(meta.content).toBe(PAGE);
    root = createRoot(host);
  });

  it("leaves the viewport alone everywhere else, where a maximum scale would stop a pinch", () => {
    for (const device of [MAC, ANDROID]) {
      on(device);
      mount();
      expect(meta.content).toBe(PAGE);
      act(() => root.unmount());
      root = createRoot(host);
      vi.restoreAllMocks();
    }
  });

  it("is parked by one rule, 16px from the bottom right, with nothing moving it", () => {
    expect(css).toContain("bottom: calc(16px + env(safe-area-inset-bottom));");
    expect(css).not.toContain("--editor-lift");
  });
});
