// @vitest-environment happy-dom
import { readFileSync } from "node:fs";
import path from "node:path";
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PublishWalk, type PublishWalkProps, type WalkProblem } from "../../components/editor/PublishWalk";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const read = (file: string) => readFileSync(path.resolve(__dirname, "../..", file), "utf8");
const css = read("app/globals.css");
const direction = read("docs/direction.md");
const rule = (selector: string) => css.slice(css.indexOf(`\n${selector} {`)).match(/{([^}]*)}/)![1];

const five: WalkProblem[] = [
  { id: "cover", where: "Cover", fix: "No picture yet. Click it and choose a file.", done: false },
  { id: "b2", where: "Image, block 2", fix: "No picture yet. Click it and choose a file.", done: false },
  { id: "b3", where: "Video, block 3", fix: "No Vimeo link yet. Paste one in Settings.", done: false },
  { id: "b4", where: "Before / after, block 4", fix: "The before picture is missing. Choose it in Settings.", done: false },
  { id: "b5", where: "Figma embed, block 5", fix: "No Figma link yet. Paste one in Settings.", done: false },
];
const fixed = (count: number) => five.map((problem, index) => ({ ...problem, done: index < count }));

let host: HTMLElement;
let root: Root;
afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

function mount(props: Partial<PublishWalkProps> = {}) {
  const fns = { onGo: vi.fn(), onNext: vi.fn(), onBack: vi.fn(), onMode: vi.fn(), onEnd: vi.fn() };
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  const draw = (next: Partial<PublishWalkProps> = {}) =>
    act(() => root.render(createElement(PublishWalk, { problems: five, at: 0, mode: "one", ...fns, ...props, ...next })));
  draw();
  return { ...fns, draw };
}
const walk = () => host.querySelector<HTMLElement>(".editor-walk")!;
const buttons = () => [...host.querySelectorAll("button")];
const names = () => buttons().map((button) => button.textContent);
const press = (name: string) => act(() => buttons().find((button) => button.textContent === name)!.click());

describe("publish walk, one at a time", () => {
  it("is the bar's alert line and names one place, with the one thing to do there", () => {
    mount({ problems: fixed(1), at: 1 });
    expect(walk().className).toBe("editor-layer editor-surface editor-walk");
    expect(walk().getAttribute("role")).toBe("alert");
    expect(walk().querySelector("strong")!.textContent).toBe("2 of 5 · Image, block 2");
    expect([...walk().querySelectorAll("p")].map((p) => p.textContent)[1]).toBe("No picture yet. Click it and choose a file.");
    expect(names()).toEqual(["Back", "Next", "Show all"]);
    for (const button of buttons()) expect(button.className).toBe("editor-btn");
  });

  it("offers no Back on the first and no Next on the last", () => {
    const { draw } = mount();
    expect(names()).toEqual(["Next", "Show all"]);
    draw({ at: 4 });
    expect(names()).toEqual(["Back", "Show all"]);
  });

  it("calls each handler once and nothing else", () => {
    const fns = mount({ at: 2 });
    press("Back");
    press("Next");
    press("Show all");
    expect(fns.onBack).toHaveBeenCalledTimes(1);
    expect(fns.onNext).toHaveBeenCalledTimes(1);
    expect(fns.onMode.mock.calls).toEqual([["all"]]);
    expect(fns.onGo).not.toHaveBeenCalled();
    expect(fns.onEnd).not.toHaveBeenCalled();
  });

  it("says Fixed in place of the instruction once the one it is on is done", () => {
    mount({ problems: fixed(2), at: 1 });
    expect(walk().textContent).toContain("2 of 5 · Image, block 2");
    expect(walk().textContent).toContain("Fixed.");
    expect(walk().textContent).not.toContain("No picture yet");
  });

  it("ends on Esc from inside it, and the key goes no further", () => {
    const { onEnd } = mount();
    const outer = vi.fn();
    // On the body: the host is React's own root, where its handlers run.
    document.body.addEventListener("keydown", outer);
    act(() => void buttons()[0].dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true })));
    expect(onEnd).toHaveBeenCalledTimes(1);
    expect(outer).not.toHaveBeenCalled();
    act(() => void buttons()[0].dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true })));
    expect(onEnd).toHaveBeenCalledTimes(1);
  });
});

describe("publish walk, show all", () => {
  it("counts them all, folds the fixed ones into the count and lists the rest as rows, the walk's own marked", () => {
    const { onGo, onMode } = mount({ problems: fixed(2), at: 2, mode: "all" });
    expect(walk().querySelector("strong")!.textContent).toBe("5 things to fix · 2 done");
    const rows = [...host.querySelectorAll<HTMLButtonElement>("ul.editor-walk-list > li > button.editor-walk-row")];
    expect(rows.map((row) => row.textContent)).toEqual([
      "Video, block 3 · No Vimeo link yet. Paste one in Settings.",
      "Before / after, block 4 · The before picture is missing. Choose it in Settings.",
      "Figma embed, block 5 · No Figma link yet. Paste one in Settings.",
    ]);
    expect(rows.map((row) => row.getAttribute("aria-current"))).toEqual(["step", null, null]);
    // A row answers with its place among all of them.
    act(() => rows[1].click());
    expect(onGo.mock.calls).toEqual([[3]]);
    press("One at a time");
    expect(onMode.mock.calls).toEqual([["one"]]);
  });

  it("says no done count while none is fixed, and thing for one", () => {
    const { draw } = mount({ mode: "all" });
    expect(walk().querySelector("strong")!.textContent).toBe("5 things to fix");
    draw({ problems: five.slice(0, 1) });
    expect(walk().querySelector("strong")!.textContent).toBe("1 thing to fix");
  });

  it("moves focus with the view: to the walk's own row, then back to Show all, and never as it opens", () => {
    const { draw } = mount({ at: 1 });
    expect(walk().contains(document.activeElement)).toBe(false);
    draw({ mode: "all" });
    expect(document.activeElement).toBe(host.querySelector('[aria-current="step"]'));
    draw({ mode: "one" });
    expect(document.activeElement!.textContent).toBe("Show all");
  });
});

describe("publish walk, all fixed", () => {
  it("says so in one line and offers no control: the bar's Publish is the action", () => {
    mount({ problems: fixed(5), at: 4, mode: "all" });
    expect(walk().textContent).toBe("All 5 fixed. Ready to publish.");
    expect(buttons()).toEqual([]);
  });
});

describe("publish walk, stylesheet and direction", () => {
  it("caps the list at a third of the window and scrolls it inside itself", () => {
    expect(rule(".editor-walk-list")).toMatch(/max-height: min\(34svh, 16rem\);[\s\S]*overflow-y: auto;\s*overscroll-behavior: contain;/);
    expect(rule(".editor-chip-wrap > .editor-walk")).toMatch(/width: auto;\s*max-width: min\(calc\(100vw - 32px\), 44rem\);/);
  });

  it("makes a row a 44px control that trades the two colors under the pointer or keyboard focus, with its own at 700", () => {
    expect(rule(".editor-walk-row")).toMatch(/min-height: 44px;[\s\S]*background: transparent;\s*color: inherit;\s*font: inherit;/);
    expect(rule('.editor-walk-row[aria-current="step"]')).toContain("font-weight: 700;");
    expect(css).toContain(".editor-walk-row:hover,\n:where(:root:not([data-keys-idle])) .editor-walk-row:focus-visible {\n  background: var(--ground);\n  color: var(--fg);\n}");
  });

  it("imports nothing but React and the kit's keys", () => {
    const froms = [...read("components/editor/PublishWalk.tsx").matchAll(/from "([^"]+)"/g)].map((m) => m[1]);
    expect(froms).toEqual(["react", "./keys"]);
  });

  it("is written into the direction", () => {
    for (const phrase of ["that line is the publish walk", '"2 of 5 · Image, block 2"', '"5 things to fix · 2 done"', "a third of the window at most", '"All 5 fixed. Ready to publish."', "a publish walk row's too", "a page menu row's or a publish walk row's fill"])
      expect(direction).toContain(phrase);
  });
});
