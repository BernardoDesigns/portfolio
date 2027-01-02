// @vitest-environment happy-dom
import { readFileSync } from "node:fs";
import path from "node:path";
import { act, createElement, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { PointerMenu, StatusChip, type PointerMenuProps, type StatusChipProps } from "../../components/editor/PointerMenu";
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const root = path.resolve(__dirname, "../..");
const css = readFileSync(path.join(root, "app/globals.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
const rule = (selector: string) => {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return css.match(new RegExp(`(?:^|[}\\n])\\s*${escaped}\\s*{([^}]*)}`))?.[1] ?? "";
};

// happy-dom lays nothing out: the menu is 400 by 46px, the window its default 1024 by 768.
beforeAll(() => {
  Object.defineProperty(HTMLElement.prototype, "offsetWidth", { configurable: true, get: () => 400 });
  Object.defineProperty(HTMLElement.prototype, "offsetHeight", { configurable: true, get: () => 46 });
  Object.defineProperty(document.documentElement, "clientWidth", { configurable: true, get: () => 1024 });
});

const noop = () => {};
let mounted: { unmount: () => void; box: HTMLElement } | null = null;
afterEach(() => {
  act(() => mounted?.unmount());
  mounted?.box.remove();
  mounted = null;
});

function mount(element: ReactNode) {
  const box = document.createElement("div");
  document.body.append(box);
  const tree = createRoot(box);
  act(() => tree.render(element));
  mounted = { unmount: () => tree.unmount(), box };
  return box;
}

const menuProps = (props: Partial<PointerMenuProps> = {}): PointerMenuProps => ({
  mode: "text",
  anchor: { top: 100, left: 40, width: 200, height: 30 },
  onOutside: noop,
  onAction: noop,
  marks: ["h2", "bold", "link"],
  ...props,
});
const chipProps = (props: Partial<StatusChipProps> = {}): StatusChipProps => ({ status: "unpublished", onAction: noop, ...props });
const press = (target: Element) => act(() => void target.dispatchEvent(new Event("pointerdown", { bubbles: true })));
const keydown = (target: Element, key: string) => act(() => void target.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true })));
const names = (box: ParentNode) => [...box.querySelectorAll("button")].map((b) => b.getAttribute("aria-label") ?? b.textContent);

describe("pointer menu", () => {
  it("draws no toolbar while nothing is selected, and the one named for its mode when something is", () => {
    const box = mount(createElement(PointerMenu, menuProps({ anchor: null })));
    expect(box.querySelector(".editor-bar")).toBeNull();
    for (const [mode, name] of [["text", "Text tools"], ["image", "Image tools"], ["block", "Block tools"]] as const) {
      const shown = mount(createElement(PointerMenu, menuProps({ mode })));
      expect(shown.querySelector(`[role="group"][aria-label="${name}"]`)).not.toBeNull();
      act(() => mounted!.unmount());
      shown.remove();
    }
  });

  it("holds the old bar's controls for each mode and has no Done", () => {
    const text = mount(createElement(PointerMenu, menuProps()));
    // Emoji rides with Link (docs/specs/emoji-picker.md).
    expect(names(text)).toEqual(["H2", "Bold", "Link", "Emoji", "Move up", "Move down", "Duplicate", "Delete"]);
    act(() => mounted!.unmount());
    const image = mount(createElement(PointerMenu, menuProps({ mode: "image" })));
    // The corner points are the one way to size an image, so no Inline, Wide or Full.
    expect(names(image)).toEqual(["Replace image", "Edit", "Alt text", "Move up", "Move down", "Duplicate", "Delete"]);
    // With no picture yet the file tool says Upload, and nothing else changes (Bernardo, Dec 24, 2026).
    const empty = mount(createElement(PointerMenu, menuProps({ mode: "image", noImage: true })));
    expect(names(empty)).toEqual(["Upload image", "Edit", "Alt text", "Move up", "Move down", "Duplicate", "Delete"]);
    act(() => mounted!.unmount());
    const block = mount(createElement(PointerMenu, menuProps({ mode: "block" })));
    expect(names(block)).toEqual(["Settings", "Move up", "Move down", "Duplicate", "Delete"]);
    expect(names(block)).not.toContain("Done");
  });

  it("sits 8px under the box on its left edge, and 8px over it when there is no room under", () => {
    const under = mount(createElement(PointerMenu, menuProps())).querySelector<HTMLElement>(".editor-pointer")!;
    expect([under.style.left, under.style.top, under.dataset.side]).toEqual(["40px", "138px", "under"]);
    act(() => mounted!.unmount());
    const over = mount(createElement(PointerMenu, menuProps({ anchor: { top: 700, left: 40, width: 200, height: 30 } }))).querySelector<HTMLElement>(".editor-pointer")!;
    // 700 - 8 - 46: it never covers the box.
    expect([over.style.top, over.dataset.side]).toEqual(["646px", "over"]);
  });

  it("keeps the menu whole inside the window, and never pins it to an edge when the box is partly scrolled out", () => {
    const pushed = mount(createElement(PointerMenu, menuProps({ anchor: { top: 100, left: 900, width: 100, height: 30 } }))).querySelector<HTMLElement>(".editor-pointer")!;
    expect(pushed.style.left).toBe("616px");
    act(() => mounted!.unmount());
    const above = mount(createElement(PointerMenu, menuProps({ anchor: { top: -20, left: 40, width: 200, height: 30 } }))).querySelector<HTMLElement>(".editor-pointer")!;
    expect(above.style.top).toBe("18px");
  });

  it("follows a new box, and folds where it stood when the anchor goes null", () => {
    const box = document.createElement("div");
    document.body.append(box);
    const tree = createRoot(box);
    const set = (props: PointerMenuProps) => act(() => tree.render(createElement(PointerMenu, props)));
    mounted = { unmount: () => tree.unmount(), box };
    const menu = () => box.querySelector<HTMLElement>(".editor-pointer")!;
    set(menuProps());
    expect(menu().style.top).toBe("138px");
    set(menuProps({ anchor: { top: 160, left: 60, width: 200, height: 30 } }));
    expect([menu().style.left, menu().style.top]).toEqual(["60px", "198px"]);
    set(menuProps({ anchor: null }));
    expect([menu().style.left, menu().style.top, menu().dataset.folded]).toEqual(["60px", "198px", ""]);
  });

  it("says the toolbar's name once when it opens and nothing when it folds", () => {
    let set: (props: PointerMenuProps) => void = noop;
    const box = document.createElement("div");
    document.body.append(box);
    const tree = createRoot(box);
    set = (props) => act(() => tree.render(createElement(PointerMenu, props)));
    mounted = { unmount: () => tree.unmount(), box };
    set(menuProps({ anchor: null }));
    const said = () => box.querySelector("[aria-live=polite]")!.textContent;
    expect(said()).toBe("");
    set(menuProps());
    expect(said()).toBe("Text tools");
    // A new box for the same element says nothing more, and a fold clears it.
    set(menuProps({ anchor: { top: 120, left: 40, width: 200, height: 30 } }));
    expect(said()).toBe("Text tools");
    set(menuProps({ anchor: null }));
    expect(said()).toBe("");
    expect(box.querySelector<HTMLElement>(".editor-pointer")!.dataset.folded).toBe("");
  });

  it("answers a press outside the menu, the chip and its layers, and no other", () => {
    const onOutside = vi.fn();
    const box = mount(createElement("div", null, createElement(PointerMenu, menuProps({ onOutside })), createElement("div", { className: "editor-chip-wrap" }, createElement("button", { id: "chip" })), createElement("p", { id: "ground" })));
    press(box.querySelector("[aria-label=Bold]")!);
    press(box.querySelector("#chip")!);
    expect(onOutside).not.toHaveBeenCalled();
    press(box.querySelector("#ground")!);
    expect(onOutside).toHaveBeenCalledTimes(1);
  });

  it("holds a press on the menu so the element keeps focus, and sends Esc to the layer first, then folds", () => {
    const calls: string[] = [];
    const mountWith = (props: Partial<PointerMenuProps>, layer?: ReactNode) =>
      mount(createElement(PointerMenu, menuProps({ onAction: (a) => calls.push(a), onOutside: () => calls.push("fold"), ...props }), layer));
    const bold = () => mounted!.box.querySelector("[aria-label=Bold]")!;
    mountWith({});
    const down = new MouseEvent("mousedown", { bubbles: true, cancelable: true });
    act(() => void bold().dispatchEvent(down));
    expect(down.defaultPrevented).toBe(true);
    keydown(bold(), "Escape");
    act(() => mounted!.unmount());
    mountWith({ settingsOpen: true }, createElement("div", { className: "editor-layer" }));
    keydown(bold(), "Escape");
    act(() => mounted!.unmount());
    mountWith({}, [createElement("form", { key: "link", className: "editor-layer" }), false]);
    keydown(bold(), "Escape");
    act(() => mounted!.unmount());
    mountWith({}, [false, null]);
    keydown(bold(), "Escape");
    expect(calls).toEqual(["fold", "settings", "link", "fold"]);
  });

  it("hangs a layer from the menu and takes it away with the fold", () => {
    const box = mount(createElement(PointerMenu, menuProps(), createElement("div", { className: "editor-layer" }, "layer")));
    expect(box.querySelector(".editor-pointer > .editor-layer")?.textContent).toBe("layer");
    expect(rule(".editor-pointer > .editor-layer")).toMatch(/left: 0;/);
    // The layer picks its own side of the menu, and takes the room it has there: taller, it scrolls inside itself.
    expect(rule('.editor-pointer[data-layer="over"] > .editor-layer')).toMatch(/bottom: calc\(100% \+ 8px\);/);
    expect(rule(".editor-pointer > .editor-layer")).toMatch(/max-height: var\(--room-y, calc\(100vh - 16px\)\);\s*overflow-y: auto;/);
  });

  it("unfolds in 320ms on the pour and folds back, with none under reduced motion", () => {
    expect(rule(".editor-pointer > .editor-bar")).toMatch(/transition: width var\(--duration-pour\) var\(--ease-pour\), clip-path var\(--duration-pour\) var\(--ease-pour\);/);
    expect(css).toMatch(/@starting-style\s*{\s*\.editor-pointer > \.editor-bar\s*{\s*clip-path:/);
    expect(rule(".editor-pointer[data-folded]")).toMatch(/visibility: hidden;/);
    expect(css).toMatch(/prefers-reduced-motion: reduce\)\s*{[^@]*\.editor-pointer > \.editor-bar,[^{]*{\s*transition: none;/);
  });
});

describe("status chip", () => {
  it("shows a page's own tools in place of the page tools, with Publish kept (the home page's bar)", () => {
    const box = mount(createElement(StatusChip, chipProps({ status: "saved", toolsOpen: true, pageTools: createElement("button", { type: "button", className: "editor-btn" }, "Discard draft") })));
    const names = [...box.querySelectorAll(".editor-bar button")].map((button) => button.getAttribute("aria-label") ?? button.textContent);
    expect(names).toEqual(["Discard draft", "Publish"]);
  });

  it("rests as a 44px dot, a normal Tab stop named by the words it is given, which stay for a reader", () => {
    const box = mount(createElement(StatusChip, chipProps({ statusText: "Live", status: "live" })));
    const button = box.querySelector<HTMLButtonElement>(".editor-chip button")!;
    expect(button.textContent).toBe("Live");
    expect(button.tabIndex).toBe(0);
    expect(button.getAttribute("aria-expanded")).toBe("false");
    expect(box.querySelector(".editor-bar")).toBeNull();
    expect(box.querySelectorAll(".editor-chip")).toHaveLength(1);
    expect(rule(".editor-chip .editor-btn")).toMatch(/width: 44px;\s*padding: 0;/);
    expect(rule(".editor-chip-words")).toMatch(/position: absolute;\s*width: 1px;/);
  });

  it("stays a dot in every state but a failure, which brings up the page tools, with the words always there for a reader", () => {
    const words = (status: StatusChipProps["status"]) => {
      const box = mount(createElement(StatusChip, chipProps({ status })));
      const out = [box.querySelector(".editor-chip-words")!.textContent, box.querySelector(".editor-bar") !== null, box.querySelector(".editor-chip button") !== null];
      act(() => mounted!.unmount());
      return out;
    };
    expect(words("saved")).toEqual(["Saved · draft", false, true]);
    expect(words("saving")).toEqual(["Saving", false, true]);
    expect(words("unpublished")).toEqual(["Unpublished changes", false, true]);
    expect(words("error")).toEqual(["Not saved", true, true]);
    expect(words("live")).toEqual(["Live", false, true]);
    expect(rule(".editor-chip-wrap[data-open] > .editor-chip")).toMatch(/display: none;/);
  });

  // The chip on fake timers: `set` renders it with new props, `shown` is what its one button says, `pass` moves the clock.
  const clocked = (run: (chip: { set: (props: Partial<StatusChipProps>) => void; button: () => HTMLButtonElement | null; shown: () => string | undefined; pass: (ms: number) => void; box: HTMLElement }) => void) => {
    vi.useFakeTimers();
    try {
      const box = document.createElement("div");
      document.body.append(box);
      const tree = createRoot(box);
      mounted = { unmount: () => tree.unmount(), box };
      const button = () => box.querySelector<HTMLButtonElement>(".editor-pinned .editor-btn");
      run({
        box,
        button,
        set: (props) => act(() => tree.render(createElement(StatusChip, chipProps(props)))),
        shown: () => button()?.textContent ?? undefined,
        pass: (ms) => act(() => void vi.advanceTimersByTime(ms)),
      });
    } finally {
      vi.useRealTimers();
    }
  };

  it("says Saving at once and keeps it 600ms, however quick the save", () =>
    clocked(({ set: render, shown, pass, box }) => {
      const set = (props: Partial<StatusChipProps>) => render({ toolsOpen: true, ...props });
      set({ status: "unpublished" });
      expect(shown()).toBe("Publish");
      set({ status: "saving" });
      expect(shown()).toBe("Saving");
      expect(box.querySelector('.editor-state .editor-dot[data-shape="ring"]')).not.toBeNull();
      pass(100);
      set({ status: "saved" });
      pass(499);
      expect(shown()).toBe("Saving");
      pass(1);
      expect(shown()).toBe("Publish");
      // A slow save has had its time, so what follows shows as it lands.
      set({ status: "saving" });
      pass(2000);
      set({ status: "saved" });
      pass(0);
      expect(shown()).toBe("Publish");
    }));

  it("gives Publishing 600ms and Published 1.5s, then folds to the dot, with the same button throughout", () =>
    clocked(({ set: render, shown, pass, box, button }) => {
      let [toolsOpen, pageOpen] = [true, true];
      const calls: string[] = [];
      const onAction = (action: string) => {
        calls.push(action);
        if (action === "tools") toolsOpen = !toolsOpen;
        if (action === "page") pageOpen = !pageOpen;
      };
      const set = (props: Partial<StatusChipProps>) => render({ toolsOpen, pageOpen, onAction, ...props });
      set({ status: "unpublished" });
      const first = button();
      set({ status: "unpublished", publishing: true });
      expect(shown()).toBe("Publishing");
      expect(box.querySelector('.editor-state .editor-dot[data-shape="dashed"]')).not.toBeNull();
      pass(50);
      set({ status: "live", publishing: false });
      pass(549);
      expect(shown()).toBe("Publishing");
      pass(1);
      expect(shown()).toBe("Published");
      expect(button()!.getAttribute("aria-disabled")).toBe("true");
      expect(button()).toBe(first);
      pass(1499);
      expect(shown()).toBe("Published");
      pass(1);
      expect(calls).toEqual(["tools"]);
      set({ status: "live" });
      expect(box.querySelector(".editor-bar")).toBeNull();
      // The page menu, still open, goes with the bar: asked once.
      set({ status: "live" });
      expect(calls).toEqual(["tools", "page"]);
      expect(rule(".editor-chip-wrap:not([data-open]) > .editor-menu")).toMatch(/display: none;/);
    }));

  it("shows Stop right after Publish, gives way to Publishing after 3s, and stops on a press of Stop only", () =>
    clocked(({ set: render, pass, button }) => {
      let stops = 0;
      const set = (props: Partial<StatusChipProps>) => render({ toolsOpen: true, onStop: () => void stops++, ...props });
      const name = () => button()!.getAttribute("aria-label");
      const shown = () => button()!.querySelector("[data-shown]")!.textContent;
      set({ status: "unpublished" });
      const first = button();
      act(() => first!.click());
      set({ status: "unpublished", publishing: true });
      expect(button()).toBe(first);
      expect([name(), shown()]).toEqual(["Stop publishing", "Stop"]);
      // The second click of a double click on Publish does nothing.
      act(() => void button()!.dispatchEvent(new MouseEvent("click", { bubbles: true, detail: 2 })));
      expect(stops).toBe(0);
      // No pointer on it and no keyboard focus: after 3s it says Publishing.
      pass(2999);
      expect(shown()).toBe("Stop");
      pass(1);
      expect([name(), shown()]).toEqual(["Publishing. Press for Stop", "Publishing"]);
      // A press on Publishing brings Stop back, and only a press on Stop stops.
      act(() => button()!.click());
      expect(shown()).toBe("Stop");
      expect(stops).toBe(0);
      // A press outside puts Publishing back at once.
      act(() => void document.body.dispatchEvent(new Event("pointerdown", { bubbles: true })));
      expect(shown()).toBe("Publishing");
      // Two quick taps, the second of them a double click by the browser's count: Stop comes back, then it stops.
      act(() => button()!.click());
      const second = new MouseEvent("click", { bubbles: true, detail: 2 });
      // Long after the press on Publish, whichever clock the events keep here.
      Object.defineProperty(second, "timeStamp", { value: Number.MAX_SAFE_INTEGER });
      act(() => void button()!.dispatchEvent(second));
      expect(stops).toBe(1);
      // The stop is on its way: the same button, and nothing to press.
      set({ status: "unpublished", publishing: true, stopping: true });
      expect(button()).toBe(first);
      expect(button()!.textContent).toBe("Stopping");
      expect(button()!.getAttribute("aria-disabled")).toBe("true");
    }));

  it("keeps the button one width as Stop and Publishing trade places", () => {
    expect(rule(".editor-flip")).toMatch(/display: inline-grid;/);
    expect(rule(".editor-flip > span")).toMatch(/grid-area: 1 \/ 1;[\s\S]*visibility: hidden;/);
    expect(rule(".editor-flip > [data-shown]")).toMatch(/visibility: visible;/);
  });

  it("comes up for a failure, sees the retry through, and folds again by itself", () =>
    clocked(({ set, shown, pass, box }) => {
      set({ status: "unpublished" });
      expect(shown()).toBeUndefined();
      set({ status: "unpublished", failed: "publish" });
      expect(shown()).toBe("Retry publish");
      press(document.body);
      expect(shown()).toBe("Retry publish");
      set({ status: "unpublished", publishing: true });
      expect(shown()).toBe("Publishing");
      set({ status: "live" });
      pass(600);
      expect(shown()).toBe("Published");
      pass(1500);
      expect(box.querySelector(".editor-bar")).toBeNull();
      // The retry's wait is no failure: a press outside folds the bar then.
      set({ status: "error" });
      set({ status: "saving" });
      expect(shown()).toBe("Saving");
      press(document.body);
      expect(box.querySelector(".editor-bar")).toBeNull();
    }));

  it("says a failed publish or save after the wait it came from, and a press on it retries that one", () =>
    clocked(({ set, shown, pass, button }) => {
      const onRetry = vi.fn();
      const onAction = vi.fn();
      set({ status: "unpublished", publishing: true, toolsOpen: true, onRetry, onAction });
      set({ status: "unpublished", failed: "publish", toolsOpen: true, onRetry, onAction });
      expect(shown()).toBe("Publishing");
      pass(600);
      expect(shown()).toBe("Retry publish");
      expect(button()!.className).toContain("editor-fill");
      act(() => button()!.click());
      expect(onRetry).toHaveBeenLastCalledWith("publish");
      set({ status: "error", onRetry, onAction });
      expect(shown()).toBe("Not saved · Retry");
      expect(button()!.className).toContain("editor-line");
      act(() => button()!.click());
      expect(onRetry).toHaveBeenLastCalledWith("save");
      expect(onAction).not.toHaveBeenCalled();
      // Without onRetry the press is the bar's own action, as it was.
      set({ status: "error", onAction });
      act(() => button()!.click());
      set({ status: "unpublished", failed: "publish", onAction });
      act(() => button()!.click());
      expect(onAction.mock.calls).toEqual([["retry"], ["publish"]]);
    }));

  it("keeps the words of a state that can't be pressed at full strength", () => {
    expect(rule('.editor-surface .editor-state[aria-disabled="true"]')).toMatch(/color: inherit;/);
  });

  it("turns the ring in front of Publishing, and holds it still under Reduce Motion", () => {
    expect(css).toMatch(/[}\n]\s*\.editor-dot\[data-shape="dashed"\]\s*{\s*animation: editor-spin var\(--duration-spin\) var\(--ease-spin\) infinite;/);
    expect(rule('.editor-state .editor-dot[data-shape="dashed"]')).not.toMatch(/animation: editor-spin var\(--duration-spin\) var\(--ease-spin\) infinite;/);
    expect(css).toMatch(/prefers-reduced-motion: reduce\)\s*{\s*\.editor-dot\[data-shape="dashed"\]\s*{\s*animation: none;/);
  });

  it("joins trouble to the bar as its own line", () => {
    expect(rule('.editor-chip-wrap[data-open]:has(> .editor-layer[role="alert"])')).toMatch(/align-items: stretch;\s*gap: 0;/);
    expect(rule('.editor-chip-wrap[data-open] > .editor-layer[role="alert"]')).toMatch(/border-bottom: 0;/);
  });

  it("says a change of status once in a polite live region, and the page tools when they open", () => {
    const box = document.createElement("div");
    document.body.append(box);
    const tree = createRoot(box);
    const set = (props: StatusChipProps) => act(() => tree.render(createElement(StatusChip, props)));
    mounted = { unmount: () => tree.unmount(), box };
    const said = () => box.querySelector("[aria-live=polite]")!.textContent;
    set(chipProps({ status: "saving" }));
    expect(said()).toBe("");
    set(chipProps({ status: "saved", statusText: "Saved · draft" }));
    expect(said()).toBe("Saved · draft");
    set(chipProps({ status: "saved", statusText: "Saved · draft", toolsOpen: true }));
    expect(said()).toBe("Page tools");
  });

  it("asks for the page tools with onAction('tools'), and draws them above the chip only while open", () => {
    const onAction = vi.fn();
    const closed = mount(createElement(StatusChip, chipProps({ onAction, status: "live" })));
    expect(closed.querySelector(".editor-bar")).toBeNull();
    act(() => void closed.querySelector<HTMLButtonElement>(".editor-chip button")!.click());
    expect(onAction).toHaveBeenCalledWith("tools");
    act(() => mounted!.unmount());
    const open = mount(createElement(StatusChip, chipProps({ toolsOpen: true, canUndo: true })));
    expect(open.querySelector('[role="group"]')?.getAttribute("aria-label")).toBe("Page tools");
    // The chip first in the DOM, the tools after it (the tools sit above it by CSS), and every control keeps its name.
    expect(names(open)).toEqual(["Unpublished changes", "Phone preview", "Tablet preview", "Desktop preview", "Undo", "Redo", "Page", "Publish"]);
    expect(css).toMatch(/\.editor-chip-wrap\s*{[^}]*position: fixed;[^}]*right: 16px;[^}]*flex-direction: column-reverse;/);
  });

  it("closes the page tools on Esc and on an outside press, the page menu first when it is open", () => {
    const calls: string[] = [];
    const props = { toolsOpen: true, onAction: (a: string) => calls.push(a) };
    const box = mount(createElement("div", null, createElement(StatusChip, chipProps(props)), createElement("p", { id: "ground" })));
    keydown(box.querySelector("[aria-label=Undo]")!, "Escape");
    press(box.querySelector("#ground")!);
    press(box.querySelector("[aria-label=Undo]")!);
    expect(calls).toEqual(["tools", "tools"]);
    act(() => mounted!.unmount());
    const open = mount(createElement("div", null, createElement(StatusChip, chipProps({ ...props, pageOpen: true }), createElement("div", { className: "editor-layer" }, "menu"))));
    calls.length = 0;
    keydown(open.querySelector("[aria-label=Undo]")!, "Escape");
    expect(calls).toEqual(["page"]);
  });

  it("folds on a press in the canvas, another document, even one its block stops, and shuts the page menu with it", () => {
    const canvas = document.implementation.createHTMLDocument("canvas");
    const block = canvas.body.appendChild(canvas.createElement("p"));
    block.addEventListener("pointerdown", (event) => event.stopPropagation());
    const calls: string[] = [];
    for (const status of ["live", "unpublished", "saving"] as const) {
      mount(createElement(StatusChip, chipProps({ status, toolsOpen: true, pageOpen: true, canvas, onAction: (a) => calls.push(a) })));
      press(block);
      expect(calls.splice(0)).toEqual(["page", "tools"]);
      act(() => mounted!.unmount());
    }
    press(block);
    expect(calls).toEqual([]);
  });

  it("shows Not saved · Retry in Publish's place after a failed save, whether or not there is something to publish", () => {
    const box = mount(createElement(StatusChip, chipProps({ toolsOpen: true, status: "error", canPublish: false })));
    expect(names(box)).toContain("Not saved · Retry");
    expect(names(box)).not.toContain("Publish");
    expect(box.querySelector(".editor-pinned .editor-btn")!.getAttribute("aria-disabled")).toBeNull();
  });

  it("hangs a layer above the chip in the same column, with no portal", () => {
    const box = mount(createElement(StatusChip, chipProps(), createElement("div", { className: "editor-layer" }, "message")));
    expect(box.querySelector(".editor-chip-wrap > .editor-layer")?.textContent).toBe("message");
    expect(rule(".editor-chip-wrap > .editor-layer")).toMatch(/position: static;/);
    expect(readFileSync(path.join(root, "components/editor/PointerMenu.tsx"), "utf8")).not.toMatch(/createPortal|react-dom"/);
  });

  it("keeps the chip's stack inside the window, its layer taking the room left and scrolling inside itself", () => {
    expect(css).toMatch(/\.editor-chip-wrap\s*{\s*max-height: calc\(100dvh - 24px - env\(safe-area-inset-bottom\)\);\s*}/);
    expect(css).toMatch(/\.editor-chip-wrap > \*\s*{\s*flex-shrink: 0;\s*}/);
    const layer = rule(".editor-chip-wrap > .editor-layer");
    expect(layer).toMatch(/flex-shrink: 1;/);
    expect(layer).toMatch(/min-height: 0;/);
    expect(layer).toMatch(/overflow-y: auto;/);
    expect(layer).toMatch(/overscroll-behavior: contain;/);
  });
});

describe("the look items carried from the editor look", () => {
  it("fills the whole bar with Ink, so the pills inside it sit on it", () => {
    expect(rule(".editor-bar")).not.toMatch(/background/);
    expect(rule(".editor-surface")).toMatch(/background: var\(--fg\);/);
  });

  it("draws no held ring: a press trades the two colors", () => {
    const held = rule('.editor-surface .editor-btn:active:not([aria-disabled="true"]),\n.editor-surface li:active');
    expect(held).toMatch(/background: var\(--ground\);\s*color: var\(--fg\);/);
    expect(held).not.toMatch(/outline/);
  });
});
