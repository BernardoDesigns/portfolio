import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { holdPlace, keepPlace, keepPlaceBetween, takePlace, twinEditor } from "../keep-place";

// Bernardo, Dec 30, 2026: "when I am in scroll down a page and enter edit mode I want my scroll position to be tracked
// so it doesnt send me back up to the page".

/** A window as far as holdPlace knows one: a page `tall` deep that scrolls no further than that. */
function page() {
  const heard = new Map<string, () => void>();
  const view = {
    at: 0,
    tall: 0,
    puts: 0,
    document: {
      documentElement: {
        get scrollHeight() {
          return view.tall;
        },
      },
    },
    get scrollY() {
      return view.at;
    },
    scrollTo({ top }: { top: number }) {
      view.puts += 1;
      view.at = Math.min(top, view.tall);
    },
    setInterval: (run: () => void, ms: number) => setInterval(run, ms),
    clearInterval: (id: number) => clearInterval(id),
    setTimeout: (run: () => void, ms: number) => setTimeout(run, ms),
    clearTimeout: (id: number) => clearTimeout(id),
    addEventListener: (type: string, run: () => void) => void heard.set(type, run),
    removeEventListener: (type: string) => void heard.delete(type),
    hears: (type: string) => heard.get(type)?.(),
    listening: () => heard.size,
  };
  return view;
}

describe("the place kept across the load into and out of edit mode", () => {
  beforeEach(() => {
    const kept = new Map<string, string>();
    vi.stubGlobal("sessionStorage", {
      getItem: (key: string) => kept.get(key) ?? null,
      setItem: (key: string, value: string) => void kept.set(key, value),
      removeItem: (key: string) => void kept.delete(key),
    });
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it("is kept for one page, read once, and only by that page", () => {
    keepPlace("/edit/work/a-study", { scrollY: 712.4 }, 1000);
    // Another page asking leaves it for the page it was kept for.
    expect(takePlace("/edit/work/other", 1001)).toBeNull();
    expect(takePlace("/edit/work/a-study/", 1002)).toBe(712);
    expect(takePlace("/edit/work/a-study", 1003)).toBeNull();
  });

  it("is nothing at the top of the page, and the top forgets an older place", () => {
    keepPlace("/edit", { scrollY: 400 }, 1000);
    keepPlace("/edit", { scrollY: 0 }, 1001);
    expect(takePlace("/edit", 1002)).toBeNull();
  });

  it("is not used after two minutes, a broken note is no place, and no storage is no error", () => {
    keepPlace("/work/a-study", { scrollY: 300 }, 1000);
    expect(takePlace("/work/a-study", 1000 + 2 * 60 * 1000)).toBeNull();
    sessionStorage.setItem("edit-place", "{not json");
    expect(takePlace("/work/a-study", 1)).toBeNull();
    sessionStorage.setItem("edit-place", JSON.stringify({ to: "/work/a-study", y: "far", at: 1 }));
    expect(takePlace("/work/a-study", 2)).toBeNull();
    vi.stubGlobal("sessionStorage", undefined);
    expect(() => keepPlace("/edit", { scrollY: 9 }, 1)).not.toThrow();
    expect(takePlace("/edit", 2)).toBeNull();
  });

  it("keeps trying until the page is tall enough, then lets go, and his own scroll stays", () => {
    vi.useFakeTimers();
    const view = page();
    holdPlace(view as unknown as Window, 500);
    expect(view.at).toBe(0);
    vi.advanceTimersByTime(300);
    view.tall = 2000;
    vi.advanceTimersByTime(100);
    expect(view.at).toBe(500);
    vi.advanceTimersByTime(100);
    expect(view.listening()).toBe(0);
    view.at = 120;
    const puts = view.puts;
    vi.advanceTimersByTime(5000);
    expect(view.at).toBe(120);
    expect(view.puts).toBe(puts);
  });

  it("lets go at a wheel, a touch, a key or a press, and after four seconds on a page that never gets tall enough", () => {
    vi.useFakeTimers();
    for (const type of ["wheel", "touchstart", "keydown", "pointerdown"]) {
      const view = page();
      holdPlace(view as unknown as Window, 500);
      view.hears(type);
      const puts = view.puts;
      view.tall = 2000;
      vi.advanceTimersByTime(1000);
      expect(view.puts).toBe(puts);
      expect(view.listening()).toBe(0);
    }
    const view = page();
    holdPlace(view as unknown as Window, 500);
    vi.advanceTimersByTime(4000);
    const puts = view.puts;
    view.tall = 2000;
    vi.advanceTimersByTime(1000);
    expect(view.puts).toBe(puts);
    expect(view.at).toBe(0);
  });

  it("is wired at both ends, and the listener every page ships takes a place on public pages only", () => {
    const shortcut = readFileSync("lib/shortcut/edit-shortcut.tsx", "utf8");
    // Kept before the sheet comes down, on the key and on the hold.
    expect(shortcut.match(/keepPlaceBetween\(location\.pathname, to\);/g)).toHaveLength(2);
    expect(shortcut).toMatch(/editPathFor\(location\.pathname\) === null \? null : takePlace\(location\.pathname\)/);
    const sheetIn = readFileSync("lib/edit/sheet-in.tsx", "utf8");
    expect(sheetIn).toMatch(/const y = takePlace\(location\.pathname\);\s*if \(y !== null\) return holdPlace\(view, y\);/);
    expect(sheetIn).toMatch(/keepPlaceBetween\(location\.pathname, path, view\);/);
  });

  it("leaves a page that has stopped growing alone, so a drag on its scroll bar is not fought", () => {
    vi.useFakeTimers();
    const view = page();
    view.tall = 300;
    holdPlace(view as unknown as Window, 500);
    expect(view.at).toBe(300);
    // He drags the scroll bar, which no event here hears: the page has not grown, so nothing puts it back.
    view.at = 40;
    vi.advanceTimersByTime(1000);
    expect(view.at).toBe(40);
    expect(view.puts).toBe(1);
  });

  it("is kept only between a case study and its own editor: not home, the index or the photography page", () => {
    expect(twinEditor("/work/a-study/")).toBe("/edit/work/a-study");
    for (const other of ["/", "/work", "/photography", "/photography/2", "/edit/work/a-study", "/nothing-here"]) expect(twinEditor(other)).toBeNull();
    const at = { scrollY: 640 };
    // In and out of a study.
    keepPlaceBetween("/work/a-study", "/edit/work/a-study", at, 1);
    expect(takePlace("/edit/work/a-study", 2)).toBe(640);
    keepPlaceBetween("/edit/work/a-study", "/work/a-study", at, 1);
    expect(takePlace("/work/a-study", 2)).toBe(640);
    // Home's editor holds the opening story still, so the same distance down is somewhere else: none kept.
    keepPlaceBetween("/", "/edit", at, 1);
    expect(takePlace("/edit", 2)).toBeNull();
    keepPlaceBetween("/work", "/edit", at, 1);
    expect(takePlace("/edit", 2)).toBeNull();
    // The photography editor has a strip over the roll and a field under every photograph: none kept.
    keepPlaceBetween("/photography", "/edit/photography", at, 1);
    expect(takePlace("/edit/photography", 2)).toBeNull();
    // Out of a study to another page: none, and the one that waited is forgotten.
    keepPlace("/work/a-study", at, 1);
    keepPlaceBetween("/edit/work/a-study", "/", at, 2);
    expect(takePlace("/work/a-study", 3)).toBeNull();
  });
});
