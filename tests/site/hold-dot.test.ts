import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { HOLD } from "@/components/home/ScrollDot";

const css = readFileSync("app/globals.css", "utf8");
const source = readFileSync("components/home/ScrollDot.tsx", "utf8");

/** The phone's way into edit mode: hold the parked scroll dot (Dec 15, 2026). */
describe("hold the scroll dot to sign in", () => {
  it("takes a second and a half, and goes where the edit shortcut goes", () => {
    expect(HOLD.ms).toBe(1500);
    expect(HOLD.to).toBe("/edit");
  });

  it("gives the dot a touch target on touch screens only, and never while it follows a pointer", () => {
    const touch = css.slice(css.indexOf("@media (hover: none) {\n  .home-dot:not([data-follow]) .home-dot-hit"));
    expect(touch).toMatch(/^@media \(hover: none\) {\n {2}\.home-dot:not\(\[data-follow\]\) \.home-dot-hit {/);
    const rule = touch.slice(0, touch.indexOf("}\n}"));
    expect(rule).toContain("inset: -8px;");
    expect(rule).toContain("pointer-events: auto;");
    // A swipe that starts on the dot still scrolls the page.
    expect(rule).toContain("touch-action: pan-y;");
    expect(rule).toContain("-webkit-touch-callout: none;");
    expect(css).toMatch(/\.home-dot-hit {\n {2}display: none;\n}/);
  });

  it("ignores a mouse, and a page that has already scrolled", () => {
    expect(source).toContain('if (following || event.pointerType === "mouse" || scrollY > 60) return;');
  });
});
