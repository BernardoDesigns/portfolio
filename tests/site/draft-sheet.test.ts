// @vitest-environment happy-dom
import fs from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { draftSheet, SHEET_POURS, SHEET_WORDS, sheetScript } from "@/components/sheet/draft-sheet";

const css = fs.readFileSync("app/globals.css", "utf8");
const own = css.slice(css.indexOf("==== Draft sheet ===="), css.indexOf("==== Progress line ===="));
const POUR = 320;
const sheet = () => document.querySelector<HTMLElement>(".draft-sheet");
const boot = () => {
  delete (window as unknown as { __draftSheet?: unknown }).__draftSheet;
  new Function(sheetScript)();
};
const at = (path: string) => (window as unknown as { happyDOM: { setURL: (url: string) => void } }).happyDOM.setURL(`https://example.test${path}`);

beforeEach(() => {
  vi.useFakeTimers();
  document.body.innerHTML = "";
  sessionStorage.clear();
  at("/work/a-study");
  boot();
});
afterEach(() => vi.useRealTimers());

describe("the draft sheet", () => {
  it("carries his logo over the words, going in and going out, in the site bar's own picture", () => {
    void draftSheet().lower(SHEET_WORDS.in);
    const words = () => [...sheet()!.querySelector(".draft-sheet-words")!.children].map((el) => el.className || el.tagName.toLowerCase());
    expect(words()).toEqual(["draft-sheet-logo", "strong", "span"]);
    expect(sheet()!.querySelector(".draft-sheet-logo")!.getAttribute("aria-hidden")).toBe("true");
    void draftSheet().frost(SHEET_WORDS.outDraft);
    expect(sheet()!.dataset.way).toBe("out");
    expect(words()).toEqual(["draft-sheet-logo", "strong", "span"]);
    const rule = own.slice(own.indexOf(".draft-sheet-logo {"));
    expect(rule.slice(0, rule.indexOf("}"))).toContain('url("/logo.webp")');
    expect(css.slice(css.indexOf(".site-nav-logo {")).split("}")[0]).toContain('url("/logo.webp")');
  });

  it("going in: comes down with its words, and answers once the pointer has turned", async () => {
    let down = false;
    void draftSheet().lower(SHEET_WORDS.in).then(() => (down = true));
    expect(sheet()!.dataset).toMatchObject({ way: "in", stage: "fall" });
    expect(sheet()!.getAttribute("role")).toBe("status");
    expect(sheet()!.querySelector("strong")!.textContent).toBe("You\u2019re on the draft.");
    expect(sheet()!.querySelector("span")!.textContent).toBe("Changes save as you type. The public page stays as it is until you press Publish.");
    await vi.advanceTimersByTimeAsync((SHEET_POURS.morphWait + SHEET_POURS.dotWait + SHEET_POURS.dot) * POUR - 10);
    expect(down).toBe(false);
    await vi.advanceTimersByTimeAsync(10);
    expect(down).toBe(true);
  });

  it("the editor's document puts it back already down, and it clears only after its 3 seconds", async () => {
    void draftSheet().lower(SHEET_WORDS.in);
    await vi.advanceTimersByTimeAsync(2200);
    document.body.innerHTML = "";
    at("/edit/work/a-study");
    boot();
    expect(sheet()!.dataset).toMatchObject({ way: "in", stage: "down" });
    expect(sheet()!.querySelector("strong")!.textContent).toBe(SHEET_WORDS.in.title);
    let gone = false;
    void draftSheet().clear().then(() => (gone = true));
    await vi.advanceTimersByTimeAsync(SHEET_POURS.hold * POUR - 2200 - 10);
    expect(sheet()!.dataset.stage).toBe("down");
    await vi.advanceTimersByTimeAsync(10);
    expect(sheet()!.dataset.stage).toBe("clear");
    await vi.advanceTimersByTimeAsync(SHEET_POURS.clear * POUR);
    expect(gone).toBe(true);
    expect(sheet()).toBeNull();
    expect(sessionStorage.getItem("draft-sheet")).toBeNull();
  });

  it("is not put back on a page that is not the editor, the sign-in dialog included, or when its note is old", async () => {
    for (const path of ["/work/a-study", "/edit/sign-in"]) {
      void draftSheet().lower(SHEET_WORDS.in);
      await vi.advanceTimersByTimeAsync(2200);
      document.body.innerHTML = "";
      at(path);
      boot();
      expect(sheet()).toBeNull();
      expect(sessionStorage.getItem("draft-sheet")).toBeNull();
    }
    void draftSheet().lower(SHEET_WORDS.in);
    await vi.advanceTimersByTimeAsync(60_000);
    document.body.innerHTML = "";
    at("/edit");
    boot();
    expect(sheet()).toBeNull();
  });

  it("stopped at the sign-in dialog with the sheet just seen, it leaves a note so the editor does not lower it again; any other page forgets", async () => {
    void draftSheet().lower(SHEET_WORDS.in);
    await vi.advanceTimersByTimeAsync(2200);
    document.body.innerHTML = "";
    at("/edit/sign-in");
    boot();
    expect(sheet()).toBeNull();
    expect(sessionStorage.getItem("draft-sheet-seen")).toBe("1");
    // Sign-in opened with no sheet before it leaves none, and a public page clears one left behind.
    sessionStorage.clear();
    boot();
    expect(sessionStorage.getItem("draft-sheet-seen")).toBeNull();
    sessionStorage.setItem("draft-sheet-seen", "1");
    at("/work/a-study");
    boot();
    expect(sessionStorage.getItem("draft-sheet-seen")).toBeNull();
  });

  it("with no sheet up, clear does nothing: the way in through the sign-in dialog", async () => {
    await draftSheet().clear();
    expect(sheet()).toBeNull();
  });

  it("an editor that never says it is ready does not leave the sheet up", async () => {
    void draftSheet().lower(SHEET_WORDS.in);
    await vi.advanceTimersByTimeAsync(2200);
    document.body.innerHTML = "";
    at("/edit");
    boot();
    await vi.advanceTimersByTimeAsync(20_000);
    expect(sheet()).toBeNull();
  });

  it("going out: frosts over the editor for its 3 seconds, then lifts off the public page by itself", async () => {
    at("/edit/work/a-study");
    let ready = false;
    void draftSheet().frost(SHEET_WORDS.outDraft, { x: 40, y: 50 }).then(() => (ready = true));
    expect(sheet()!.dataset).toMatchObject({ way: "out", stage: "frost" });
    const pointer = sheet()!.querySelector<HTMLElement>(".draft-sheet-pointer")!;
    expect(pointer.hidden).toBe(false);
    expect(pointer.style.translate).toBe("40px 50px");
    await vi.advanceTimersByTimeAsync(SHEET_POURS.hold * POUR - 10);
    expect(ready).toBe(false);
    await vi.advanceTimersByTimeAsync(10);
    expect(ready).toBe(true);
    document.body.innerHTML = "";
    at("/work/a-study");
    boot();
    expect(sheet()!.dataset).toMatchObject({ way: "out", stage: "up" });
    expect(sheet()!.querySelector("strong")!.textContent).toBe("Your draft is saved.");
    await vi.advanceTimersByTimeAsync(100);
    expect(sheet()!.dataset.stage).toBe("lift");
    await vi.advanceTimersByTimeAsync(SHEET_POURS.fall * POUR);
    expect(sheet()).toBeNull();
    expect(sessionStorage.getItem("draft-sheet")).toBeNull();
  });

  it("the pointer is drawn only once the mouse has been seen, and follows it", () => {
    void draftSheet().lower(SHEET_WORDS.in);
    const pointer = sheet()!.querySelector<HTMLElement>(".draft-sheet-pointer")!;
    expect(pointer.hidden).toBe(true);
    window.dispatchEvent(Object.assign(new Event("pointermove"), { pointerType: "touch", clientX: 5, clientY: 5 }));
    expect(pointer.hidden).toBe(true);
    window.dispatchEvent(Object.assign(new Event("pointermove"), { pointerType: "mouse", clientX: 120, clientY: 80 }));
    expect(pointer.hidden).toBe(false);
    expect(pointer.style.translate).toBe("120px 80px");
    expect(pointer.getAttribute("aria-hidden")).toBe("true");
  });

  it("the next document draws the pointer where the last one left the mouse, so the dot stays through the way in", () => {
    window.dispatchEvent(Object.assign(new Event("pointermove"), { pointerType: "mouse", clientX: 300, clientY: 200 }));
    void draftSheet().lower(SHEET_WORDS.in);
    window.dispatchEvent(new Event("pagehide"));
    document.body.innerHTML = "";
    at("/edit");
    boot();
    expect(sheet()!.dataset).toMatchObject({ way: "in", stage: "down" });
    const pointer = sheet()!.querySelector<HTMLElement>(".draft-sheet-pointer")!;
    expect(pointer.hidden).toBe(false);
    expect(pointer.style.translate).toBe("300px 200px");
    expect(sessionStorage.getItem("draft-sheet-at")).toBeNull();
  });

  it("writes its words as text, never as markup", () => {
    void draftSheet().lower({ title: "<img src=x>", text: "<b>bold</b>" });
    expect(sheet()!.querySelector("img")).toBeNull();
    expect(sheet()!.querySelector("strong")!.textContent).toBe("<img src=x>");
  });

  it("ships with no editor code: the script stands alone and the file imports nothing", () => {
    const file = fs.readFileSync("components/sheet/draft-sheet.ts", "utf8");
    expect(file).not.toMatch(/^import /m);
    expect(sheetScript.startsWith("try{(")).toBe(true);
    expect(fs.readFileSync("app/layout.tsx", "utf8")).toMatch(/<body>\s*\{\/\*[^*]*\*\/\}\s*<script dangerouslySetInnerHTML=\{\{ __html: sheetScript \}\} \/>/);
  });

  it("the stylesheet keeps the script's times, in pours", () => {
    const pours = (rule: RegExp) => [...own.match(rule)![0].matchAll(/var\(--duration-pour\) \* ([\d.]+)/g)].map((m) => Number(m[1]));
    expect(pours(/\[data-stage="fall"\] {[^}]*}/)).toEqual([SHEET_POURS.fall]);
    expect(pours(/\[data-stage="lift"\] {[^}]*}/)).toEqual([SHEET_POURS.fall]);
    expect(pours(/\[data-stage="clear"\] {[^}]*}/)).toEqual([SHEET_POURS.clear]);
    expect(pours(/\.draft-sheet-words {\s*animation[^}]*}/)).toEqual([SHEET_POURS.words, SHEET_POURS.wordsWait]);
    expect(pours(/animation: sheet-shrink[^;]*;/)).toEqual([SHEET_POURS.arrow, SHEET_POURS.morphWait]);
    expect(pours(/animation: sheet-grow[^;]*;/)).toEqual([SHEET_POURS.dot, SHEET_POURS.morphWait + SHEET_POURS.dotWait]);
    expect(SHEET_POURS.hold * POUR).toBe(3000);
  });

  it("the stylesheet: over everything, in the page's two colors and the editor's pink, still under reduced motion", () => {
    expect(own).toMatch(/\.draft-sheet {[^}]*position: fixed;[^}]*inset: 0;[^}]*z-index: 1000;/);
    expect(own).not.toMatch(/#[0-9a-f]{3,8}\b|rgb\(/i);
    expect(own.match(/var\(--color-signal\)/g)).toHaveLength(2);
    for (const line of own.match(/animation: sheet-[^;]+;/g)!) expect(line).toMatch(/var\(--duration-pour\)[^;]*var\(--ease-pour\)/);
    expect(own).not.toMatch(/\btransition\s*:/);
    expect(own).toMatch(/@media \(prefers-reduced-motion: reduce\) {\s*\.draft-sheet,\s*\.draft-sheet \* {\s*animation: none !important;/);
    expect(own).toMatch(/\[data-stage="clear"\] {[^}]*pointer-events: none;/);
  });
});
