// @vitest-environment happy-dom
import { readFileSync } from "node:fs";
import path from "node:path";
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { POUR, PointerDot, pointFromEvent, pour, type Point } from "../../components/editor/PointerDot";
import { editedAt, EDITS, FIELD, FOLLOWS, HERO_CONTROLS, KEEPS, PARKED, UNDER_DOT, wearsDot } from "../../lib/edit/pointer-yields";
// Tells React that act() wraps the renders below.
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const root = path.resolve(__dirname, "../..");
const read = (file: string) => readFileSync(path.join(root, file), "utf8");
const css = read("app/globals.css");
const block = css.slice(css.indexOf("/* ==== Pointer dot ===="));
const plain = block.replace(/\/\*[\s\S]*?\*\//g, "");
const rule = (selector: string) => {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return plain.match(new RegExp(`(?:^|[}\\n])\\s*${escaped}\\s*{([^}]*)}`))?.[1] ?? "";
};

// The one selector that hides the cursor, as the stylesheet writes it, on one line.
const none = plain.match(/([^{}]*){\s*cursor: none;\s*}/)![1].replace(/\s+/g, " ").replace(/\( /g, "(").replace(/ \)/g, ")").trim();

describe("the pour", () => {
  it("runs on the stylesheet's curve and duration", () => {
    expect(css).toContain(`--duration-pour: ${POUR.duration}ms;`);
    expect(css).toContain(`--ease-pour: cubic-bezier(${POUR.curve.join(", ")});`);
  });

  it("starts at 0, ends at 1, and only rises", () => {
    expect(pour(0)).toBeCloseTo(0, 5);
    expect(pour(1)).toBeCloseTo(1, 5);
    let last = 0;
    for (let t = 0.05; t <= 1; t += 0.05) {
      expect(pour(t)).toBeGreaterThanOrEqual(last);
      last = pour(t);
    }
    // cubic-bezier(0.7, 0, 0.2, 1) starts slow: a third of the way in it has covered less than a third.
    expect(pour(1 / 3)).toBeLessThan(1 / 3);
  });
});

describe("pointFromEvent", () => {
  const at = { clientX: 40, clientY: 25 };

  it("gives null for touch and pen, and the point for a mouse", () => {
    expect(pointFromEvent({ pointerType: "touch", ...at })).toBeNull();
    expect(pointFromEvent({ pointerType: "pen", ...at })).toBeNull();
    expect(pointFromEvent({ pointerType: "mouse", ...at })).toEqual({ x: 40, y: 25 });
  });

  it("adds the frame's offset, its border included, in top-window coordinates", () => {
    const frame = { getBoundingClientRect: () => ({ left: 200, top: 60 }), clientLeft: 1, clientTop: 2 } as unknown as HTMLElement;
    expect(pointFromEvent({ pointerType: "mouse", ...at }, frame)).toEqual({ x: 241, y: 87 });
    expect(pointFromEvent({ pointerType: "touch", ...at }, frame)).toBeNull();
  });
});

describe("the dot", () => {
  it("is drawn hidden, aria-hidden, with a pencil and no label", () => {
    const out = renderToStaticMarkup(createElement(PointerDot, { point: { x: 5, y: 5 } }));
    expect(out).toMatch(/^<div class="pointer-dot" aria-hidden="true" hidden="">\s*<svg[^>]*aria-hidden="true"/);
    expect(out).toContain('d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"');
    expect(out.replace(/<[^>]*>/g, "")).toBe("");
    expect(out).not.toMatch(/tabindex|role=|aria-label/);
  });

  it("is 32px Ink on the shadow token, with a 1px Poured grey edge, and takes no pointer", () => {
    const dot = rule(".pointer-dot");
    expect(dot).toMatch(/width: 32px;\s*height: 32px;/);
    expect(dot).toMatch(/margin: -16px 0 0 -16px;/);
    expect(dot).toMatch(/border: var\(--rule-divider\) solid var\(--ground\);/);
    expect(dot).toMatch(/background: var\(--fg\);/);
    expect(dot).toMatch(/color: var\(--ground\);/);
    expect(dot).toMatch(/box-shadow: var\(--editor-shadow\);/);
    expect(dot).toMatch(/pointer-events: none;/);
    expect(rule(".pointer-dot svg")).toMatch(/width: 16px;\s*height: 16px;/);
  });

  it("moves by script alone: no animation or transform in its styles, and the one transition is its fade", () => {
    expect(plain).not.toMatch(/animation|transform|translate/);
    expect(plain.match(/transition:[^;]*;/g)).toEqual([
      expect.stringMatching(/^transition:\s*opacity calc\(var\(--duration-pour\) \/ 2\) var\(--ease-pour\),\s*display calc\(var\(--duration-pour\) \/ 2\) allow-discrete;$/),
      "transition: none;",
    ]);
    expect(plain).toMatch(/\.pointer-dot\[hidden\]\s*{\s*display: none;\s*opacity: 0;/);
    expect(plain).toMatch(/@media \(prefers-reduced-motion: reduce\)\s*{\s*\.pointer-dot\s*{\s*transition: none;/);
    expect(read("components/editor/PointerDot.tsx")).toMatch(/el\.style\.translate = /);
  });

  it("is not drawn without a hovering, fine pointer", () => {
    expect(plain).toMatch(/@media not all and \(hover: hover\) and \(pointer: fine\)\s*{\s*\.pointer-dot\s*{\s*display: none;/);
  });
});

// The dot in a DOM, with a fake clock for frames and a fake matchMedia.
describe("following the pointer", () => {
  let hover = true;
  let reduced = false;
  let frames = new Map<number, (now: number) => void>();
  let next = 0;
  const mounted: { unmount: () => void; box: HTMLElement }[] = [];

  function mount(first: Point | null) {
    vi.stubGlobal("matchMedia", (query: string) => ({ matches: query.includes("reduced") ? reduced : hover, media: query }));
    vi.stubGlobal("requestAnimationFrame", (callback: (now: number) => void) => {
      frames.set(++next, callback);
      return next;
    });
    vi.stubGlobal("cancelAnimationFrame", (id: number) => void frames.delete(id));
    const box = document.body.appendChild(document.createElement("div"));
    const tree = createRoot(box);
    mounted.push({ unmount: () => tree.unmount(), box });
    const show = (point: Point | null) => act(() => tree.render(createElement(PointerDot, { point })));
    show(first);
    const dot = box.querySelector<HTMLElement>(".pointer-dot")!;
    // The frame the page would run at `now`, if one is waiting.
    const frame = (now: number) => {
      const [id, callback] = [...frames][0] ?? [];
      if (id) frames.delete(id);
      callback?.(now);
    };
    const where = () => dot.style.translate;
    return { dot, show, frame, where };
  }

  afterEach(() => {
    for (const { unmount, box } of mounted.splice(0)) {
      act(unmount);
      box.remove();
    }
    vi.unstubAllGlobals();
    [hover, reduced, frames, next] = [true, false, new Map(), 0];
  });

  it("appears on the pointer with no pour and no frame, and is hidden again for null", () => {
    const { dot, show, where } = mount(null);
    expect(dot.hidden).toBe(true);
    show({ x: 100, y: 50 });
    expect(dot.hidden).toBe(false);
    expect(where()).toBe("100px 50px");
    expect(frames.size).toBe(0);
    show(null);
    expect(dot.hidden).toBe(true);
    show({ x: 300, y: 80 });
    expect(where()).toBe("300px 80px");
    expect(frames.size).toBe(0);
  });

  it("pours to the pointer in 320ms, one frame at a time, and schedules nothing once it has arrived", () => {
    const { show, frame, where } = mount({ x: 0, y: 0 });
    show({ x: 200, y: 100 });
    expect(frames.size).toBe(1);
    frame(1000);
    expect(where()).toBe("0px 0px");
    frame(1160);
    const [x] = where().split("px");
    expect(Number(x)).toBeGreaterThan(0);
    expect(Number(x)).toBeLessThan(200);
    frame(1320);
    expect(where()).toBe("200px 100px");
    expect(frames.size).toBe(0);
  });

  it("rides the latest point after the pour, and rests with no frame once the pointer is still", () => {
    const { show, frame, where } = mount({ x: 0, y: 0 });
    show({ x: 200, y: 0 });
    frame(1000);
    frame(1200);
    show({ x: 260, y: 0 });
    // The pour is over and a point arrived since the last frame: the dot sits on it, and one more frame checks it is still.
    frame(1400);
    expect(where()).toBe("260px 0px");
    expect(frames.size).toBe(1);
    frame(1416);
    expect(where()).toBe("260px 0px");
    expect(frames.size).toBe(0);
    // A move after rest is a new pour from where the dot sits.
    show({ x: 300, y: 0 });
    frame(2000);
    expect(where()).toBe("260px 0px");
  });

  it("writes one update per frame, and starts no second loop while one runs", () => {
    const { show, frame } = mount({ x: 0, y: 0 });
    show({ x: 50, y: 0 });
    show({ x: 80, y: 0 });
    show({ x: 120, y: 0 });
    expect(frames.size).toBe(1);
    frame(0);
    expect(frames.size).toBe(1);
  });

  it("sits on the pointer exactly under reduced motion, with no frame", () => {
    reduced = true;
    const { show, where } = mount({ x: 0, y: 0 });
    show({ x: 200, y: 100 });
    expect(where()).toBe("200px 100px");
    expect(frames.size).toBe(0);
  });

  it("stays hidden and writes nothing without a hovering, fine pointer", () => {
    hover = false;
    const { dot, show, where } = mount({ x: 10, y: 10 });
    show({ x: 20, y: 20 });
    expect(dot.hidden).toBe(true);
    expect(where()).toBe("");
    expect(frames.size).toBe(0);
  });

  it("drops its waiting frame when the pointer leaves", () => {
    const { show } = mount({ x: 0, y: 0 });
    show({ x: 90, y: 0 });
    expect(frames.size).toBe(1);
    show(null);
    expect(frames.size).toBe(0);
  });
});

describe("the stylesheet", () => {
  it("ends the file with this block, behind the editor kit's", () => {
    expect(css.indexOf("/* ==== Pointer dot ====")).toBeGreaterThan(css.indexOf("/* ==== Editor kit: the canvas"));
    expect(css.trimEnd().endsWith("}")).toBe(true);
    expect(css.match(/\/\* ==== Pointer dot ====/g)).toHaveLength(1);
  });

  it("outlines what a click would grab with a dashed 1px Ink line, 4px outside its edge, the header's title included", () => {
    const hover = rule("[data-edit-canvas] [data-edit-hover]");
    expect(hover).toMatch(/outline: var\(--rule-divider\) dashed var\(--hover-edge, var\(--fg\)\);/);
    expect(hover).toMatch(/outline-offset: var\(--hover-inset, 4px\);/);
    // There is no fill under the headline, so it draws the outline like any other element.
    expect(plain).not.toContain(".case-header h1[data-edit-hover]");
    // Two outline shorthands: the rule above, and the one that draws it on a block's own box (below); the kit test's
    // allow-list holds both.
    expect(plain.match(/(?<![-\w])outline\s*:(?! none)/g)).toHaveLength(2);
  });

  it("draws the outline on a block's own box, the one the frame draws around, and never on its wrapper, which spans the grid", () => {
    expect(rule("[data-edit-canvas] .editor-block[data-edit-hover]")).toMatch(/outline-style: none;/);
    const own = rule("[data-edit-canvas] .editor-block[data-edit-hover] > .editor-pick + *");
    expect(own).toMatch(/outline: var\(--rule-divider\) dashed var\(--hover-edge, var\(--fg\)\);/);
    expect(own).toMatch(/outline-offset: var\(--hover-inset, 4px\);/);
  });

  it("hides the cursor all over the edit page, for a hovering, fine pointer, outside the editor's own controls, the page's own links, open fields, and while the dot is parked", () => {
    const media = plain.match(/@media \(hover: hover\) and \(pointer: fine\)\s*{([\s\S]*)}\s*$/)![1];
    // One rule hides the cursor, and it is the script's own, word for word.
    expect(media.match(/cursor: none;/g)).toHaveLength(1);
    expect(none).toBe(UNDER_DOT);
    // The whole page wears the dot, its ground too (Bernardo, Dec 28, 2026), but not while an element is open: then the
    // dot is parked in that element's menu and the browser's pointer is back everywhere.
    expect(none.startsWith(":is([data-edit-canvas]:not([data-edit-parked]), [data-edit-canvas]:not([data-edit-parked]) *):not(")).toBe(true);
    expect(PARKED).toBe("data-edit-parked");
    const kept = none.slice(none.indexOf("):not(") + 6);
    for (const own of [".editor-surface", ".editor-frame", ".editor-add", ".index-edit-btn", ".index-new", ".editor-dialog", ".draft-sheet"]) expect(kept).toContain(`${own},`);
    expect(kept).toMatch(/^([^:]*, :is\([^:]*\) > button), :is\(\1\) \*,/);
    // A link or a control of the page's own keeps its hand, with whatever is inside it.
    expect(kept).toContain(`${FOLLOWS}, :is(${FOLLOWS}) *,`);
    expect(kept).toContain(':is(input, textarea, [contenteditable]:not([contenteditable="false"])):focus,');
    expect(kept).toContain(':is(input, textarea, [contenteditable]:not([contenteditable="false"])):focus *)');
    // The exceptions take the normal cursor back from what they sit in: by name where they always did, and with no
    // weight for every other control, so a rule that names a cursor (a grip's grab) still wins.
    expect(media).toMatch(/\[data-edit-canvas\] :is\(\.editor-surface, \.editor-frame, \.editor-add\),\s*\[data-edit-canvas\] :is\(input, textarea, [^{]*:focus\s*{\s*cursor: auto;/);
    expect(media).toMatch(/:where\(\[data-edit-canvas\]\) :where\(button, \[role="switch"\], [^{]*\) {\s*cursor: auto;/);
  });
});

// A stand-in for a DOM: each element answers closest() for the selectors it sits in, so the rule is checked without a browser.
describe("the one rule for the dot", () => {
  const at = (inside: string[], focused?: { matches: (s: string) => boolean; contains: (e: unknown) => boolean }) =>
    ({ closest: (selector: string) => (inside.includes(selector) ? { on: selector } : null), ownerDocument: { activeElement: focused ?? null } }) as unknown as Element;

  const page = (parked = false) => ({ documentElement: { hasAttribute: (name: string) => parked && name === PARKED } });
  const on = (inside: string[], focused?: { matches: (s: string) => boolean; contains: (e: unknown) => boolean }, parked = false) =>
    ({ closest: (selector: string) => (inside.includes(selector) ? { on: selector } : null), ownerDocument: { activeElement: focused ?? null, ...page(parked) } }) as unknown as Element;

  it("puts the dot on the mouse all over the page, and takes it off for the editor's controls and the page's own links", () => {
    expect(wearsDot(null)).toBe(false);
    // The page's ground, a rule, the gap between two blocks: the dot, as over anything a click edits (Bernardo, Dec 28, 2026).
    expect(wearsDot(on([]))).toBe(true);
    expect(wearsDot(on([EDITS]))).toBe(true);
    expect(wearsDot(on([KEEPS]))).toBe(false);
    expect(wearsDot(on([EDITS, KEEPS]))).toBe(false);
    expect(wearsDot(on([FOLLOWS]))).toBe(false);
  });

  it("parks the dot while an element is open: the mouse wears none anywhere on the page", () => {
    expect(wearsDot(on([], undefined, true))).toBe(false);
    expect(wearsDot(on([EDITS], undefined, true))).toBe(false);
  });

  it("makes way inside the field that has focus, and nowhere else", () => {
    const field = (holds: boolean) => ({ matches: (selector: string) => selector === FIELD, contains: () => holds });
    expect(wearsDot(on([EDITS], field(true)))).toBe(false);
    expect(wearsDot(on([EDITS], field(false)))).toBe(true);
    // Focus on something that takes no text (a block's Tab stop) opens nothing.
    expect(wearsDot(on([EDITS], { matches: () => false, contains: () => true }))).toBe(true);
  });

  it("outlines only what a click would edit", () => {
    expect(editedAt(null)).toBeNull();
    expect(editedAt(at([]))).toBeNull();
    expect(editedAt(at([EDITS]))).toEqual({ on: EDITS });
    // The editor's own controls are never outlined, inside something edited or not.
    expect(editedAt(at([EDITS, KEEPS]))).toBeNull();
    expect(editedAt(at([KEEPS]))).toBeNull();
    const field = (holds: boolean) => ({ matches: (selector: string) => selector === FIELD, contains: () => holds });
    expect(editedAt(at([EDITS], field(true)))).toBeNull();
    expect(editedAt(at([EDITS], field(false)))).toEqual({ on: EDITS });
  });

  it("names a field, a block's own box and its Tab stop, and in the header only the title", () => {
    expect(EDITS.split(", ")).toEqual([
      "input", "textarea", '[contenteditable]:not([contenteditable="false"])',
      ".editor-block > .editor-pick", ".editor-block > .editor-pick + :not(.case-header)", ".case-header h1",
    ]);
    expect(EDITS.startsWith(`${FIELD}, `)).toBe(true);
    expect(EDITS.endsWith(".case-header h1")).toBe(true);
  });

  it("is the one rule both pointers follow: home and photography, and a case study's canvas", () => {
    for (const file of ["lib/edit/home-pointer.tsx", "lib/puck/chrome.tsx"]) {
      const source = read(file);
      expect(source).toMatch(/wearsDot\(/);
      expect(source).not.toMatch(/YIELDS|FOLLOWS|KEEPS/);
    }
  });
});

describe("the page's own links", () => {
  const OWN = ':is(a[href], button, [role="switch"]):not(.editor-block *, [contenteditable] *)';

  it("keep their hand: nothing a click would edit holds them, and the dot is hidden there", async () => {
    // What the selector picks is checked in a browser, by the PointerDot story PageLinks: jsdom can't read it.
    expect((await import("../../lib/edit/pointer-yields")).FOLLOWS).toBe(OWN);
    // A link or a button of the page's own is left out of the rule that hides the cursor, by that same selector.
    expect(none).toContain(`${OWN}, :is(${OWN}) *`);
    expect(rule(`[data-edit-canvas]:has(${OWN}:hover) .pointer-dot`)).toMatch(/opacity: 0;/);
  });
});

describe("the hero numbers' controls", () => {
  it("gives the cursor back over add and remove, where the editor hides the dot too, by one selector", () => {
    expect(none).toContain(`${HERO_CONTROLS},`);
    expect(KEEPS.endsWith(`, ${HERO_CONTROLS}`)).toBe(true);
  });
});

describe("direction", () => {
  it("has one line for the pointer follower under Light and motion", () => {
    const section = read("docs/direction.md").match(/^## Light and motion\n([\s\S]*?)\n## /m)![1];
    const lines = section.split("\n").filter((line) => /32px Ink dot/.test(line));
    expect(lines).toHaveLength(1);
    expect(lines[0]).toMatch(/320ms on cubic-bezier\(0\.7, 0, 0\.2, 1\)/);
    expect(lines[0]).toMatch(/prefers-reduced-motion/);
  });
});
