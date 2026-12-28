// @vitest-environment happy-dom
import fs from "node:fs";
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { describe, expect, it, vi } from "vitest";
import { edgeScroll, photoAt, PhotoRollEditor } from "../photo-roll-editor";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const source = fs.readFileSync("lib/edit/photo-roll-editor.tsx", "utf8");
const css = fs.readFileSync("app/globals.css", "utf8").replace(/\s+/g, " ");

describe("carrying a photo on the roll", () => {
  it("scrolls the page only near the window's top or bottom, faster the nearer the edge, and never past its top speed", () => {
    expect(edgeScroll(400, 800)).toBe(0);
    expect(edgeScroll(96, 800)).toBe(0);
    expect(edgeScroll(704, 800)).toBe(0);
    expect(edgeScroll(48, 800)).toBe(-9);
    expect(edgeScroll(0, 800)).toBe(-18);
    expect(edgeScroll(-200, 800)).toBe(-18);
    expect(edgeScroll(752, 800)).toBe(9);
    expect(edgeScroll(800, 800)).toBe(18);
    expect(edgeScroll(2000, 800)).toBe(18);
  });

  it("lands on the photo under the pointer, by its place on the roll, and nowhere off the roll", () => {
    document.body.innerHTML = "<ol><li><img /></li><li><div><button></button></div></li></ol><ol id='other'><li></li></ol>";
    const [roll, other] = [...document.querySelectorAll("ol")];
    const under = vi.fn();
    document.elementFromPoint = under;
    under.mockReturnValue(roll.querySelector("button"));
    expect(photoAt(roll, 10, 10)).toBe(1);
    under.mockReturnValue(roll.querySelector("img"));
    expect(photoAt(roll, 10, 10)).toBe(0);
    under.mockReturnValue(other.querySelector("li"));
    expect(photoAt(roll, 10, 10)).toBeNull();
    under.mockReturnValue(document.body);
    expect(photoAt(roll, 10, 10)).toBeNull();
    under.mockReturnValue(null);
    expect(photoAt(roll, 10, 10)).toBeNull();
    expect(photoAt(null, 10, 10)).toBeNull();
  });

  it("follows the pointer itself: the browser's own drag and drop, which never moved a photo for the owner, is gone", async () => {
    expect(source).not.toMatch(/draggable|onDragStart|onDragEnd|dataTransfer\.setData/);
    const host = document.body.appendChild(document.createElement("div"));
    const root = createRoot(host);
    const initial = ["a", "b", "c"].map((name) => ({ src: `/media/${name}.webp`, alt: "", width: 30, height: 20, name }));
    const props = { initial, span: 6, children: null };
    act(() => root.render(createElement(PhotoRollEditor, props)));
    const rows = () => [...host.querySelectorAll<HTMLElement>("ol.photos > li")];
    const order = () => rows().map((row) => row.querySelector(".editor-roll-grip")!.getAttribute("aria-label")!.match(/, (\w)\./)![1]).join("");
    const send = (type: string, row: number) =>
      act(async () => void rows()[row].querySelector(".editor-roll-grip")!.dispatchEvent(new PointerEvent(type, { bubbles: true, button: 0, pointerId: 1, clientX: 10, clientY: 400 })));
    // Presses the first photo's grip and carries it over the last one.
    const carry = async () => {
      document.elementFromPoint = () => rows()[2];
      await send("pointerdown", 0);
      expect(rows().map((row) => "held" in row.dataset)).toEqual([true, false, false]);
      await send("pointermove", 0);
      expect(rows().map((row) => "onto" in row.dataset)).toEqual([false, false, true]);
    };
    const letGo = () => rows().every((row) => !("held" in row.dataset) && !("onto" in row.dataset));
    // Taken away mid-carry, by the system or by another element, the photo goes back where it was.
    for (const lost of ["pointercancel", "lostpointercapture"]) {
      await carry();
      await send(lost, 0);
      expect([lost, order(), letGo()]).toEqual([lost, "abc", true]);
    }
    // Let go over the last photo, it lands there.
    await carry();
    await send("pointerup", 0);
    expect([order(), letGo()]).toEqual(["bca", true]);
    act(() => root.unmount());
    host.remove();
    // A finger on the grip carries the photo and does not scroll the page.
    expect(css).toMatch(/\.editor-roll-grip \{.*?touch-action: none; \}/);
    expect(css).toContain('.editor-roll .photos li[data-onto]::after { content: ""; position: absolute; inset: calc(var(--rule-outline) * -2); border: var(--rule-outline) solid var(--fg); pointer-events: none; }');
  });

  it("every photo but the first has Send to top, named on hover and for a screen reader", () => {
    expect(source).toMatch(/\{index > 0 \? \(\s*<button[^>]*?className="editor-btn editor-roll-top"\s+title="Send to top"\s+aria-label=\{`Send \$\{nameOf\(photo, index\)\} to top`\}/);
    // The photo goes; the person stays: no focus follows it, and the photo beside it is held where it stood.
    expect(source).toContain("onClick={() => sendToTop(photo.src)}");
    expect(source).toContain("move(from, 0, false);");
    expect(source).toContain('window.scrollBy({ top: row.getBoundingClientRect().top - held.top, behavior: "instant" })');
  });
});
