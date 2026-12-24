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

  it("hides and shows with the eye: once per press, named for what a press does", () => {
    const { onHide, draw } = mount();
    act(() => button("Hide Field notes").click());
    expect(onHide).toHaveBeenCalledTimes(1);
    expect(onHide).toHaveBeenCalledWith("s1", true);
    draw({ rows: rows.map((row) => (row.id === "s1" ? { ...row, hidden: true } : row)) });
    expect(button("Show Field notes").getAttribute("aria-pressed")).toBe("true");
    expect(host.querySelector("li[data-hidden]")?.textContent).toContain("Field notes");
  });

  it("says Draft or Unpublished changes in front of the arrow behind Publish's dot, and nothing for Published or no status", () => {
    const stands = ["Draft", "Unpublished changes", "Published"] as const;
    mount({ rows: [...rows.map((row, i) => ({ ...row, status: stands[i] })), { id: "s3", title: "Bare", href: "/work/3" }] });
    const ways = [...host.querySelectorAll(".index-way")];
    expect(ways.map((way) => way.innerHTML.replace(/<svg.*<\/svg>/, "ARROW"))).toEqual([
      '<span class="index-status"><span class="editor-dot" data-shape="ready" aria-hidden="true"></span>Draft</span>ARROW',
      '<span class="index-status"><span class="editor-dot" data-shape="ready" aria-hidden="true"></span>Unpublished changes</span>ARROW',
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
    expect(words[0].closest("li")?.contains(button("Show Field notes"))).toBe(true);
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

describe("the lock", () => {
  const hiddenRows = rows.map((row) => (row.id === "s1" ? { ...row, hidden: true } : row));
  const pointer = (el: Element, type: string, pointerType: string) =>
    act(() => void el.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerType })));
  // A press by finger: the events a browser sends, the click counted (detail 1) as a real one is.
  const tap = (el: Element) => {
    pointer(el, "pointerdown", "touch");
    act(() => void el.dispatchEvent(new MouseEvent("click", { bubbles: true, detail: 1 })));
  };
  const hinted = (el: Element) => el.hasAttribute("data-hint");

  // The eye decides whether a study is listed, the lock whether it opens (Bernardo, Dec 24, 2026): the two are apart.
  it("is on every row, listed or hidden, but a sample's, and on none without onLock", () => {
    const { draw } = mount({ rows: hiddenRows, onLock: vi.fn() });
    expect(host.querySelectorAll(".index-edit-lock")).toHaveLength(3);
    expect(host.querySelectorAll("li[data-lockable]")).toHaveLength(3);
    expect(button("Lock Atlas").getAttribute("aria-pressed")).toBe("false");
    expect(button("Lock Field notes").getAttribute("aria-pressed")).toBe("false");
    // A listed study, locked: its row is not dimmed, its eye still hides it, and it keeps its arrow.
    draw({ rows: rows.map((row) => (row.id === "s2" ? { ...row, locked: true } : row)) });
    expect(button("Unlock Clinic").getAttribute("aria-pressed")).toBe("true");
    expect(button("Hide Clinic").getAttribute("aria-pressed")).toBe("false");
    const clinic = button("Unlock Clinic").closest("li")!;
    expect(clinic.hasAttribute("data-hidden")).toBe(false);
    expect(clinic.querySelector(".index-way svg")).not.toBeNull();
    expect(clinic.textContent).not.toContain("Password needed");
    // Hidden and locked at once.
    draw({ rows: hiddenRows.map((row) => (row.id === "s1" ? { ...row, locked: true } : row)) });
    expect(button("Unlock Field notes").closest("li")!.hasAttribute("data-hidden")).toBe(true);
    // A sample can't be locked: no button, no slot.
    draw({ rows: rows.map((row) => (row.id === "s0" ? { ...row, noLock: true } : row)) });
    expect(host.querySelectorAll(".index-edit-lock")).toHaveLength(2);
    expect(host.querySelectorAll("li[data-lockable]")).toHaveLength(2);
    expect(host.querySelector("li:not([data-lockable]) .index-edit-lock")).toBeNull();
    draw({ rows: hiddenRows, onLock: undefined });
    expect(host.querySelector(".index-edit-lock")).toBeNull();
    expect(host.querySelector("li[data-lockable]")).toBeNull();
  });

  it("with a mouse or a key, reports the new value on one press", () => {
    const onLock = vi.fn();
    const { draw } = mount({ rows: hiddenRows, onLock });
    act(() => button("Lock Field notes").click());
    expect(onLock).toHaveBeenLastCalledWith("s1", true);
    draw({ rows: hiddenRows.map((row) => ({ ...row, locked: row.id === "s1" })) });
    act(() => button("Unlock Field notes").click());
    expect(onLock).toHaveBeenLastCalledWith("s1", false);
    expect(onLock).toHaveBeenCalledTimes(2);
  });

  it("on touch, shows on the first tap and locks on the second; a tap elsewhere puts it back", () => {
    const onLock = vi.fn();
    mount({ rows: hiddenRows, onLock });
    const lock = button("Lock Field notes");
    tap(lock);
    expect(hinted(lock)).toBe(true);
    pointer(document.body, "pointerdown", "touch");
    expect(hinted(lock)).toBe(false);
    tap(lock);
    expect(onLock).not.toHaveBeenCalled();
    tap(lock);
    expect(onLock).toHaveBeenCalledTimes(1);
    expect(onLock).toHaveBeenCalledWith("s1", true);
    expect(hinted(lock)).toBe(false);
  });
});

describe("the new row", () => {
  const open = () => act(() => button("+ New case study").click());

  it("shows alone with no studies, closed, until pressed", () => {
    mount({ rows: [] });
    expect(host.querySelectorAll("li[data-row]")).toHaveLength(0);
    expect(host.querySelector("input")).toBeNull();
    open();
    expect(document.activeElement).toBe(field());
  });

  it("creates once with the trimmed title, and says a blank one", () => {
    const { onCreate } = mount();
    open();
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
    open();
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
    open();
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
    open();
    type("Half");
    key(field(), "Escape");
    expect(host.querySelector("input")).toBeNull();
    expect(document.activeElement).toBe(button("+ New case study"));
    open();
    expect(field().value).toBe("");
  });

  it("closes on Cancel like Esc, creates nothing, and hides Cancel while a study is being made", () => {
    const { onCreate, draw } = mount();
    open();
    type("Half");
    act(() => button("Cancel").click());
    expect(onCreate).not.toHaveBeenCalled();
    expect(host.querySelector("input")).toBeNull();
    expect(document.activeElement).toBe(button("+ New case study"));
    open();
    expect(field().value).toBe("");
    draw({ pending: true });
    expect(button("Cancel")).toBeUndefined();
  });

  it("names the field from a visible label above it", () => {
    mount();
    open();
    // The label points at the field by id: Cancel sits beside the field, and must not be named by the label.
    expect(host.querySelector(`label[for="${field().id}"]`)?.textContent).toBe("Case study title");
    expect(field().hasAttribute("aria-label")).toBe(false);
  });

  it("points the field at a message that exists (C74)", () => {
    mount();
    open();
    const id = field().getAttribute("aria-describedby")!;
    expect(host.querySelector(`[id="${id}"]`)).not.toBeNull();
  });
});

describe("the look", () => {
  const rule = (selector: string) => css.match(new RegExp(`${selector.replace(/[.[\]()]/g, "\\$&")}\\s*{([^}]*)}`))?.[1] ?? "";

  it("gives the grip and the eye a 44 by 44px hit area", () => {
    expect(rule(".index-edit-btn")).toMatch(/min-width: 44px;[\s\S]*min-height: 44px;/);
  });

  it("holds a hidden row's number and title at 50 percent, its year and status whole, and a carried row on the ground, the one shadow and the grabbing cursor, with no transition", () => {
    expect(rule(".index-edit-row[data-hidden] :is(.index-num, .index-title)")).toContain("opacity: 0.5;");
    // Nothing else on a hidden row is dimmed: not the link, the arrow, the status words or their dot.
    expect(css.match(/\.index-edit-row\[data-hidden\][^{]*{/g)).toEqual([".index-edit-row[data-hidden] :is(.index-num, .index-title) {"]);
    expect(direction).toContain("A hidden study's row has its number and title at 50 percent strength with the eye struck through; its arrow, its status words and their dot stay whole");
    const carried = rule(".index-edit-row[data-carried]");
    expect(carried).toContain("background-color: var(--ground)");
    expect(carried).toContain("box-shadow: var(--editor-shadow)");
    expect(carried).toContain("cursor: grabbing");
    expect(carried).toContain("transition: none;");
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
    const none = css.match(/\[data-edit-canvas\] :not\(([^{]*)\) {\s*cursor: none;/)![1];
    for (const keeps of [".index-edit-btn, .index-edit-btn *", ".index-new, .index-new *"]) expect(none).toContain(keeps);
    // Sign out left the page, and its class left the rule with it.
    expect(css).not.toContain(".edit-control");
    expect(rule(".index-edit-btn")).toContain("cursor: pointer");
    expect(rule(".index-new-btn")).toContain("cursor: pointer");
  });

  it("is named in the direction", () => {
    for (const phrase of ["index row's number and title at 50 percent opacity", "dashed 1px outline of the new case study row", "1px line under its title field", "index row carried by its grip", "slide one slot toward its place", "glides from where it was let go into its slot", "every row slides back to its place", "setting the transforms of the index rows during a drag", 'the label "Case study title" in JetBrains Mono at the chrome size'])
      expect(direction).toContain(phrase);
  });
});
