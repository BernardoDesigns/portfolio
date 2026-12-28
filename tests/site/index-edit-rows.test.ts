// @vitest-environment happy-dom
import { readFileSync } from "node:fs";
import path from "node:path";
import { act, createElement, type ComponentProps } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { IndexEditList } from "../../components/editor/IndexEditList";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const css = readFileSync(path.resolve(__dirname, "../../app/globals.css"), "utf8");
const direction = readFileSync(path.resolve(__dirname, "../../docs/direction.md"), "utf8");

const rows = ["Atlas", "Field notes", "Clinic"].map((title, i) => ({ id: `s${i}`, title, href: `/work/${i}` }));
let host: HTMLElement;
let root: Root;

afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

function mount(props: Partial<ComponentProps<typeof IndexEditList>> = {}) {
  const fns = { onMove: vi.fn(), onHide: vi.fn(), onCreate: vi.fn() };
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  const draw = (next: Partial<ComponentProps<typeof IndexEditList>> = {}) =>
    act(() => root.render(createElement(IndexEditList, { rows, ...fns, ...props, ...next })));
  draw();
  return { ...fns, draw };
}

const button = (name: string) => [...host.querySelectorAll("button")].find((b) => b.getAttribute("aria-label") === name || b.textContent === name)!;
const key = (el: Element, k: string) => act(() => void el.dispatchEvent(new KeyboardEvent("keydown", { key: k, bubbles: true, cancelable: true })));
const status = () => host.querySelector("p.sr-only[role=status]")!;
// The row menu is fixed to the screen, over the page.
const menu = () => document.querySelector(".index-edit-menu[data-open]")!;
const line = (name: string) => [...menu().querySelectorAll("button")].find((b) => b.textContent === name)!;
const open = (title: string) => act(() => button(`More for ${title}`).click());
const pick = (title: string, name: string) => {
  open(title);
  act(() => line(name).click());
};
const field = () => host.querySelector<HTMLInputElement>("input")!;
const type = (value: string) =>
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(field(), value);
    field().dispatchEvent(new Event("input", { bubbles: true }));
  });

describe("a row", () => {
  it("numbers the studies by place and links each title", () => {
    mount();
    expect([...host.querySelectorAll(".index-num")].map((n) => n.textContent)).toEqual(["01", "02", "03"]);
    expect(host.querySelectorAll("a")[1].getAttribute("href")).toBe("/work/1");
  });

  it("hides and shows from its menu: once per press, named for what a press does", () => {
    const { onHide, draw } = mount();
    pick("Field notes", "Hide from the index");
    expect(onHide).toHaveBeenCalledTimes(1);
    expect(onHide).toHaveBeenCalledWith("s1", true);
    draw({ rows: rows.map((row) => (row.id === "s1" ? { ...row, hidden: true } : row)) });
    pick("Field notes", "Show in the index");
    expect(onHide).toHaveBeenLastCalledWith("s1", false);
    expect(host.querySelector("li[data-hidden]")?.textContent).toContain("Field notes");
    // The dimmed title is all that says so to the eye: no mark stands in the row for it (Bernardo, Dec 24, 2026).
    expect(host.querySelector("li[data-hidden] .index-mark")).toBeNull();
  });

  it("says Draft or Unpublished changes in front of the arrow behind Publish's dot, and nothing for Published or no status", () => {
    const stands = ["Draft", "Unpublished changes", "Published"] as const;
    mount({ rows: [...rows.map((row, i) => ({ ...row, status: stands[i] })), { id: "s3", title: "Bare", href: "/work/3" }] });
    const ways = [...host.querySelectorAll(".index-way")];
    expect(ways.map((way) => way.innerHTML.replace(/<svg.*<\/svg>/, "ARROW"))).toEqual([
      '<span class="index-notes"><span class="index-status"><span class="editor-dot" data-shape="ready" aria-hidden="true"></span><span class="index-status-words">Draft</span></span></span>ARROW',
      '<span class="index-notes"><span class="index-status"><span class="editor-dot" data-shape="ready" aria-hidden="true"></span><span class="index-status-words">Unpublished changes</span></span></span>ARROW',
      "ARROW",
      "ARROW",
    ]);
    // The words are in the link, so they are read with the title; the dot is not.
    expect(host.querySelectorAll("a")[0].textContent).toBe("01AtlasDraft");
    // The dot is the bar's own, so the pink has one rule; the words keep one line.
    expect(css).toMatch(/\.index-status\s*{[^}]*white-space: nowrap;/);
    expect(css).not.toMatch(/\.index-status[^{]*{[^}]*(color-signal|opacity)/);
    expect(direction).toContain("that same dot in front of the words Draft or Unpublished changes on an index row in edit mode");
    // The public row takes no note.
    expect(readFileSync(path.resolve(__dirname, "../../app/(site)/work/page.tsx"), "utf8")).not.toMatch(/note=|status=/);
  });

  it("moves one place per Up or Down and says it, and reports nothing at the ends", () => {
    const { onMove } = mount();
    key(button("Move Field notes"), "ArrowUp");
    expect(onMove).toHaveBeenLastCalledWith(1, 0);
    expect(status().textContent).toBe("Moved to 1 of 3");
    key(button("Move Atlas"), "ArrowUp");
    key(button("Move Clinic"), "ArrowDown");
    expect(onMove).toHaveBeenCalledTimes(1);
  });

  it("says a hidden study is hidden, after the study, in a visually hidden element", () => {
    mount({ rows: rows.map((row) => (row.id === "s1" ? { ...row, hidden: true } : row)) });
    const words = host.querySelectorAll("li[data-row] .sr-only");
    expect(words).toHaveLength(1);
    expect(words[0].textContent).toBe("Hidden");
    expect(words[0].previousElementSibling?.textContent).toContain("Field notes");
    expect(words[0].closest("li")?.contains(button("More for Field notes"))).toBe(true);
  });

  it("leaves a key move with no slide set on any row", () => {
    mount();
    key(button("Move Field notes"), "ArrowUp");
    expect([...host.querySelectorAll<HTMLElement>("li[data-row]")].map((row) => row.style.transform)).toEqual(["", "", ""]);
  });

  it("clears its status once it has been heard", () => {
    vi.useFakeTimers();
    mount();
    key(button("Move Field notes"), "ArrowDown");
    expect(status().textContent).toBe("Moved to 3 of 3");
    act(() => void vi.advanceTimersByTime(1000));
    expect(status().textContent).toBe("");
    vi.useRealTimers();
  });

  it("with one study reports nothing on Up and Down", () => {
    const { onMove } = mount({ rows: rows.slice(0, 1) });
    key(button("Move Atlas"), "ArrowUp");
    key(button("Move Atlas"), "ArrowDown");
    expect(onMove).not.toHaveBeenCalled();
  });
});

describe("the more menu", () => {
  const hiddenRows = rows.map((row) => (row.id === "s1" ? { ...row, hidden: true } : row));
  const all = { onLock: vi.fn(), onDuplicate: vi.fn(), onUnpublish: vi.fn(), onDelete: vi.fn() };
  const lines = () => [...menu().querySelectorAll('[role="menuitem"]')].map((line) => line.textContent);

  it("ends every row with one button, and nothing of the eye or the lock is left as a button", () => {
    mount({ rows: hiddenRows, ...all });
    expect(host.querySelectorAll("li[data-row] .index-edit-more")).toHaveLength(3);
    expect(host.querySelectorAll("li[data-row] button")).toHaveLength(6);
    const dots = button("More for Atlas");
    expect(dots.getAttribute("aria-haspopup")).toBe("menu");
    expect(dots.getAttribute("aria-expanded")).toBe("false");
    expect(document.querySelector(".index-edit-menu")).toBeNull();
  });

  it("opens with focus on its first line, a label over each group and an icon on every line", () => {
    mount({ rows: rows.map((row) => ({ ...row, live: true })), ...all });
    open("Atlas");
    expect(button("More for Atlas").getAttribute("aria-expanded")).toBe("true");
    expect(lines()).toEqual(["Hide from the index", "Lock behind the password", "Duplicate case study", "Unpublish…", "Delete case study…"]);
    expect([...menu().querySelectorAll("small")].map((label) => label.textContent)).toEqual(["On Publish", "Right away"]);
    expect(menu().querySelectorAll('[role="menuitem"] > svg')).toHaveLength(5);
    expect(document.activeElement?.textContent).toBe("Hide from the index");
  });

  it("says what a press would do: Show for a hidden study, Remove the password for a locked one", () => {
    mount({ rows: hiddenRows.map((row) => ({ ...row, locked: row.id === "s1" })), ...all });
    open("Field notes");
    expect(lines().slice(0, 2)).toEqual(["Show in the index", "Remove the password"]);
  });

  it("has Copy link for a study on the site that is hidden: off the index or behind the password, and for no other", async () => {
    const onCopy = vi.fn(async () => true);
    const withCopy = { ...all, onCopy };
    // Hidden but not on the site: no link to send.
    const { draw } = mount({ rows: hiddenRows, ...withCopy });
    open("Field notes");
    expect(lines()).not.toContain("Copy link");
    key(document.activeElement!, "Escape");
    // On the site and listed: anyone finds it.
    draw({ rows: rows.map((row) => ({ ...row, live: true })) });
    open("Atlas");
    expect(lines()).not.toContain("Copy link");
    key(document.activeElement!, "Escape");
    draw({ rows: rows.map((row) => ({ ...row, live: true, hidden: row.id === "s0", locked: row.id === "s2" })) });
    for (const [title, id] of [["Atlas", "s0"], ["Clinic", "s2"]]) {
      open(title);
      expect(lines().slice(2, 4)).toEqual(["Copy link", "Duplicate case study"]);
      await act(async () => [...menu().querySelectorAll<HTMLElement>('[role="menuitem"]')].find((line) => line.textContent === "Copy link")!.click());
      expect(onCopy).toHaveBeenLastCalledWith(id);
      // The line says so, and the menu is still there to read it.
      expect(lines()).toContain("Link copied");
      key(document.activeElement!, "Escape");
    }
  });

  it("has Unpublish only for a study that is live, and no lock, unpublish or delete for a sample", () => {
    const { draw } = mount({ rows, ...all });
    open("Atlas");
    expect(lines()).toEqual(["Hide from the index", "Lock behind the password", "Duplicate case study", "Delete case study…"]);
    key(document.activeElement!, "Escape");
    draw({ rows: rows.map((row) => ({ ...row, live: true, noLock: row.id === "s0" })) });
    open("Atlas");
    expect(lines()).toEqual(["Hide from the index", "Duplicate case study"]);
  });

  it("with no callbacks for them has neither a lock line nor the right away group", () => {
    mount();
    open("Atlas");
    expect(lines()).toEqual(["Hide from the index"]);
    expect([...menu().querySelectorAll("small")].map((label) => label.textContent)).toEqual(["On Publish"]);
    expect(menu().querySelector("hr")).toBeNull();
  });

  it("reports a lock press with the new value, and Duplicate with the study, once each, and closes", () => {
    const fns = { ...all, onLock: vi.fn(), onDuplicate: vi.fn() };
    const { draw } = mount({ rows, ...fns });
    pick("Field notes", "Lock behind the password");
    expect(fns.onLock).toHaveBeenCalledWith("s1", true);
    expect(button("More for Field notes").getAttribute("aria-expanded")).toBe("false");
    draw({ rows: rows.map((row) => ({ ...row, locked: row.id === "s1" })) });
    pick("Field notes", "Remove the password");
    expect(fns.onLock).toHaveBeenLastCalledWith("s1", false);
    expect(fns.onLock).toHaveBeenCalledTimes(2);
    pick("Clinic", "Duplicate case study");
    expect(fns.onDuplicate).toHaveBeenCalledTimes(1);
    expect(fns.onDuplicate).toHaveBeenCalledWith("s2");
  });

  it("asks before Unpublish and Delete, in the menu's place, with focus on Keep it, and fires from the second button only", async () => {
    const fns = { ...all, onUnpublish: vi.fn(), onDelete: vi.fn(), facts: vi.fn(async () => ({ locked: true, never: true })) };
    mount({ rows: rows.map((row) => ({ ...row, live: true })), ...fns });
    open("Clinic");
    act(() => line("Unpublish…").click());
    expect(fns.onUnpublish).not.toHaveBeenCalled();
    const ask = menu().querySelector('[role="alertdialog"]')!;
    expect(ask.textContent).toContain('Unpublish "Clinic"? Its page goes offline and you keep it here.');
    expect(document.activeElement?.textContent).toBe("Keep it");
    // What it may say about GitHub comes from the study's facts, asked as the question opens.
    expect(fns.facts).toHaveBeenCalledWith("s2");
    expect(ask.textContent).toContain("public GitHub repo");
    await act(async () => {});
    expect(menu().textContent).not.toContain("public GitHub repo");
    // Keep it brings the menu back, with focus on the line that asked.
    act(() => line("Keep it").click());
    expect(document.activeElement?.textContent).toBe("Unpublish…");
    act(() => line("Delete case study…").click());
    await act(async () => {});
    expect(menu().textContent).toContain("It was never on GitHub");
    expect(fns.onDelete).not.toHaveBeenCalled();
    act(() => line("Delete case study").click());
    expect(fns.onDelete).toHaveBeenCalledTimes(1);
    expect(fns.onDelete).toHaveBeenCalledWith("s2");
    expect(fns.onUnpublish).not.toHaveBeenCalled();
  });

  it("moves with the arrows, closes on Esc with focus back on the dots, and rolls back off the page", () => {
    vi.useFakeTimers();
    mount({ rows, ...all });
    open("Atlas");
    key(document.activeElement!, "ArrowDown");
    expect(document.activeElement?.textContent).toBe("Lock behind the password");
    key(document.activeElement!, "ArrowUp");
    key(document.activeElement!, "ArrowUp");
    expect(document.activeElement?.textContent).toBe("Delete case study…");
    key(document.activeElement!, "Escape");
    expect(document.activeElement).toBe(button("More for Atlas"));
    expect(button("More for Atlas").getAttribute("aria-expanded")).toBe("false");
    expect(document.querySelector(".index-edit-menu")!.hasAttribute("data-open")).toBe(false);
    act(() => void vi.advanceTimersByTime(400));
    expect(document.querySelector(".index-edit-menu")).toBeNull();
    vi.useRealTimers();
  });

  it("closes on a press anywhere else, and a second press of the dots", () => {
    mount({ rows, ...all });
    open("Atlas");
    act(() => void document.body.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true })));
    expect(button("More for Atlas").getAttribute("aria-expanded")).toBe("false");
    open("Atlas");
    act(() => button("More for Atlas").click());
    expect(button("More for Atlas").getAttribute("aria-expanded")).toBe("false");
  });

  it("under a finger comes up as a sheet with a handle that closes it; a key gets the hung menu", () => {
    mount({ rows, ...all });
    const dots = button("More for Atlas");
    act(() => void dots.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, pointerType: "touch" })));
    act(() => void dots.dispatchEvent(new MouseEvent("click", { bubbles: true, detail: 1 })));
    expect(document.querySelector(".index-edit-menu")!.hasAttribute("data-touch")).toBe(true);
    act(() => document.querySelector<HTMLElement>(".index-edit-menu-handle")!.click());
    expect(dots.getAttribute("aria-expanded")).toBe("false");
  });

  it("on a phone the sheet comes up even when the press landed beside the dots and only the click reached them", () => {
    const real = window.matchMedia;
    window.matchMedia = ((query: string) => ({ matches: query === "(hover: none), (pointer: coarse)", media: query, addEventListener() {}, removeEventListener() {} })) as unknown as typeof window.matchMedia;
    try {
      mount({ rows, ...all });
      const dots = button("More for Atlas");
      // No pointerdown on the dots: iOS sends a near miss's click to the nearest button.
      act(() => void dots.dispatchEvent(new MouseEvent("click", { bubbles: true, detail: 1 })));
      expect(document.querySelector(".index-edit-menu")!.hasAttribute("data-touch")).toBe(true);
    } finally {
      window.matchMedia = real;
    }
  });

  it("puts a lock in front of a locked row's arrow, said as Locked, and keeps the arrow", () => {
    mount({ rows: rows.map((row) => ({ ...row, locked: row.id === "s2", status: row.id === "s2" ? ("Draft" as const) : undefined })), ...all });
    expect(host.querySelectorAll(".index-mark")).toHaveLength(1);
    const way = button("More for Clinic").closest("li")!.querySelector(".index-way")!;
    expect(way.querySelector(".index-notes .index-mark .sr-only")?.textContent).toBe("Locked");
    // Status, then the lock, then the arrow.
    expect(way.querySelector(".index-notes")!.firstElementChild?.className).toBe("index-status");
    expect(way.lastElementChild?.tagName.toLowerCase()).toBe("svg");
    expect(way.textContent).not.toContain("Password needed");
  });
});

describe("the new row", () => {
  const openNew = () => act(() => button("+ New case study").click());

  it("shows alone with no studies, closed, until pressed", () => {
    mount({ rows: [] });
    expect(host.querySelectorAll("li[data-row]")).toHaveLength(0);
    expect(host.querySelector("input")).toBeNull();
    openNew();
    expect(document.activeElement).toBe(field());
  });

  it("creates once with the trimmed title, and says a blank one", () => {
    const { onCreate } = mount();
    openNew();
    type("   ");
    key(field(), "Enter");
    expect(onCreate).not.toHaveBeenCalled();
    expect(host.querySelector(".index-new-message")?.textContent).toBe("Give it a title");
    type("  New study ");
    expect(host.querySelector(".index-new-message")?.textContent).toBe("");
    key(field(), "Enter");
    expect(onCreate).toHaveBeenCalledTimes(1);
    expect(onCreate).toHaveBeenCalledWith("New study");
  });

  it("waits while pending: read-only, a second Enter does nothing, and it says Creating", () => {
    const { onCreate, draw } = mount();
    openNew();
    type("New study");
    key(field(), "Enter");
    draw({ pending: true });
    expect(field().readOnly).toBe(true);
    expect(host.querySelector(".index-new-message")?.textContent).toBe("Creating New study");
    key(field(), "Enter");
    key(field(), "Escape");
    expect(onCreate).toHaveBeenCalledTimes(1);
    expect(host.querySelector("input")).not.toBeNull();
  });

  it("keeps the title and says the error, and closes when the wait ends with no error", () => {
    const { draw } = mount();
    openNew();
    type("New study");
    draw({ pending: true });
    draw({ pending: false, error: "Could not create it." });
    expect(field().value).toBe("New study");
    expect(field().readOnly).toBe(false);
    expect(host.querySelector(".index-new-message")?.textContent).toBe("Could not create it.");
    draw({ pending: true, error: undefined });
    draw({ pending: false });
    expect(host.querySelector("input")).toBeNull();
    expect(document.activeElement).toBe(button("+ New case study"));
  });

  it("closes on Esc, drops what was typed and gives focus back", () => {
    mount();
    openNew();
    type("Half");
    key(field(), "Escape");
    expect(host.querySelector("input")).toBeNull();
    expect(document.activeElement).toBe(button("+ New case study"));
    openNew();
    expect(field().value).toBe("");
  });

  it("closes on Cancel like Esc, creates nothing, and hides Cancel while a study is being made", () => {
    const { onCreate, draw } = mount();
    openNew();
    type("Half");
    act(() => button("Cancel").click());
    expect(onCreate).not.toHaveBeenCalled();
    expect(host.querySelector("input")).toBeNull();
    expect(document.activeElement).toBe(button("+ New case study"));
    openNew();
    expect(field().value).toBe("");
    draw({ pending: true });
    expect(button("Cancel")).toBeUndefined();
  });

  it("names the field from a visible label above it", () => {
    mount();
    openNew();
    // The label points at the field by id: Cancel sits beside the field, and must not be named by the label.
    expect(host.querySelector(`label[for="${field().id}"]`)?.textContent).toBe("Case study title");
    expect(field().hasAttribute("aria-label")).toBe(false);
  });

  it("points the field at a message that exists (C74)", () => {
    mount();
    openNew();
    const id = field().getAttribute("aria-describedby")!;
    expect(host.querySelector(`[id="${id}"]`)).not.toBeNull();
  });
});

describe("the look", () => {
  const rule = (selector: string) => css.match(new RegExp(`${selector.replace(/[.[\]()]/g, "\\$&")}\\s*{([^}]*)}`))?.[1] ?? "";

  it("gives the grip and the dots a 44 by 44px hit area", () => {
    expect(rule(".index-edit-btn")).toMatch(/min-width: 44px;[\s\S]*min-height: 44px;/);
  });

  it("holds a hidden row's number and title at 50 percent, its year and status whole, and a carried row on the ground, the one shadow and the grabbing cursor, with no transition", () => {
    expect(rule(".index-edit-row[data-hidden] :is(.index-num, .index-title)")).toContain("opacity: 0.5;");
    // Nothing else on a hidden row is dimmed: not the link, the arrow, the status words or their dot.
    expect(css.match(/\.index-edit-row\[data-hidden\][^{]*{/g)).toEqual([".index-edit-row[data-hidden] :is(.index-num, .index-title) {"]);
    expect(direction).toContain("A hidden study's row has its number and title at 50 percent strength and nothing else says so; its arrow, its status words and their dot stay whole");
    const carried = rule(".index-edit-row[data-carried]");
    expect(carried).toContain("background-color: var(--ground)");
    expect(carried).toContain("box-shadow: var(--editor-shadow)");
    expect(carried).toContain("cursor: grabbing");
    expect(carried).toContain("transition: none;");
  });

  it("ends the row with the dots on the list's edge, their fill drawn clear of the arrow beside them", () => {
    const more = rule(".index-edit-more");
    expect(more).toMatch(/justify-self: end;[\s\S]*width: 44px;/);
    expect(more).toContain("clip-path: inset(4px 8px round var(--editor-radius));");
    // The narrow last track is what brings the arrow in: 16px on a computer, 26px and 15px on the two phone widths.
    expect(css).toMatch(/\.index-list\.index-edit-list {\s*grid-template-columns: 44px auto 1fr auto 16px;/);
    expect(css).toMatch(/@media \(width < 700px\) {\s*\.index-list\.index-edit-list {\s*grid-template-columns: 44px auto 1fr auto 26px;/);
    // Nothing of the eye and lock buttons, or of the phone's column of icons, is left.
    expect(css).not.toMatch(/index-edit-(eye|lock)|index-lock-|data-lockable/);
  });

  it("keeps a phone row on one line: the way beside the title, and the status as its dot alone", () => {
    const phone = css.slice(css.indexOf("/* On a phone the row keeps to one line"));
    expect(phone).toMatch(/\.index-edit-list \.index-way {\s*grid-column: 3;\s*margin: 0;/);
    expect(phone).toMatch(/\.index-edit-list \.index-status-words {[^}]*clip-path: inset\(50%\);/);
  });

  it("unrolls the menu over the pour from the dots' square, as a sheet under a finger, and at once under reduced motion", () => {
    const menu = rule(".index-edit-menu");
    expect(menu).toContain("position: fixed;");
    for (const side of ["top", "left", "width", "height"]) expect(menu).toContain(`${side} var(--duration-pour) var(--ease-pour)`);
    expect(rule(".index-edit-menu:not([data-open])")).toContain("pointer-events: none;");
    expect(rule(".index-edit-menu[data-touch]")).toMatch(/inset: auto 0 0;[\s\S]*transform: translateY\(100%\);[\s\S]*transition: transform var\(--duration-pour\) var\(--ease-pour\);/);
    expect(css).toMatch(/@media \(prefers-reduced-motion: reduce\) {\s*\.index-edit-menu,\s*\.index-edit-menu\[data-touch\] {\s*transition: none;/);
    // The sheet takes the dock's swipe: held it follows the finger with no pour, and the page behind holds still.
    expect(rule(".index-edit-menu[data-touch][data-held]")).toContain("transition: none;");
    expect(readFileSync(path.resolve(__dirname, "../../components/editor/RowMenu.tsx"), "utf8")).toMatch(/if \(open && touch && box\.current\) return swipeDock\(box\.current, \(\) => close\(\)\);/);
    expect(direction).toContain("the page behind holds still while it is up, and a swipe down closes it the same way");
    // The index is its own layer, so it rises with its menu: the footer and the Top button after it stay under the menu.
    expect(rule(".home-index")).toContain("isolation: isolate;");
    expect(rule(".home-index:has(.index-edit-menu)")).toContain(`z-index: ${/z-index: (\d+);/.exec(menu)![1]};`);
    expect(direction).toContain("The dots open the row's menu");
    expect(direction).toContain('Under "Right away": duplicate, unpublish (a live study only) and delete');
  });

  it("slides a row by transform over the pour, steps under reduced motion, and never slides a carried row", () => {
    expect(rule(".index-edit-row")).toContain("transition: transform var(--duration-pour) var(--ease-pour);");
    expect(css).toMatch(/@media \(prefers-reduced-motion: reduce\) {\s*\.index-edit-row {\s*transition: none;/);
  });

  it("draws the new row dashed in Ink with the editor's 2px corner, in the mono", () => {
    expect(rule(".index-new-btn")).toContain("border: var(--rule-divider) dashed var(--fg)");
    expect(rule(".index-new-btn")).toContain("border-radius: var(--editor-radius)");
    expect(rule(".index-edit-list > .index-new")).toContain("font-family: var(--font-mono)");
  });

  it("leaves the hand on the index's controls: the edit dot hides the cursor nowhere on the grip, the eye or the new row", () => {
    // The one rule that hides the cursor covers the whole page, and leaves out these controls and everything in them.
    const kept = css.match(/:is\(\[data-edit-canvas\]:not\(\[data-edit-parked\]\), [^{]*?\):not\(([^{]*)\) {\s*cursor: none;/)![1];
    const [own, within] = kept.trim().split("\n").map((line) => line.trim());
    for (const keeps of [".index-edit-btn", ".index-new"]) expect(own.split(", ")).toContain(keeps);
    expect(within).toBe(`:is(${own.replace(/,$/, "")}) *,`);
    // Sign out left the page, and its class left the rule with it.
    expect(css).not.toContain(".edit-control");
    expect(rule(".index-edit-btn")).toContain("cursor: pointer");
    // No sticky hover on a phone: the fill there is an open menu's or a key's focus, and the reset comes before the open rule.
    const sticky = css.indexOf('@media (hover: none) {\n  .index-edit-btn:hover:not(:where(:root:not([data-keys-idle])) :focus-visible) {\n    background: transparent;\n    color: var(--fg);');
    expect(sticky).toBeGreaterThan(-1);
    expect(css.indexOf('.index-edit-more[aria-expanded="true"] {')).toBeGreaterThan(sticky);
    expect(rule(".index-new-btn")).toContain("cursor: pointer");
  });

  it("is named in the direction", () => {
    for (const phrase of ["index row's number and title at 50 percent opacity", "dashed 1px outline of the new case study row", "1px line under its title field", "index row carried by its grip", "slide one slot toward its place", "glides from where it was let go into its slot", "every row slides back to its place", "setting the transforms of the index rows during a drag", 'the label "Case study title" in JetBrains Mono at the chrome size'])
      expect(direction).toContain(phrase);
  });
});
