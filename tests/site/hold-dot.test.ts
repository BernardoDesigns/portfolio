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

  it("has a ring of its own: 16px of Marking pink that touches the 48px dot (Bernardo, Dec 24, 2026)", () => {
    const ring = css.match(/ {2}\.home-dot-hit::after \{([^}]*)\}/)![1];
    // The box is the 64px touch target plus 8px a side: 80px. The mask starts at the dot's edge, 24px from its middle.
    expect(ring).toContain("inset: -8px;");
    expect(ring).toContain("mask: radial-gradient(circle, transparent 23.5px, var(--fg) 24px);");
    expect(ring).toContain("background: conic-gradient(var(--color-signal) calc(var(--held, 0) * 1turn), color-mix(in srgb, var(--color-signal) 25%, transparent) 0);");
    expect(ring, "it never widens the touch target").toContain("pointer-events: none;");
    expect(css).toMatch(/\.home-dot\[data-held\] \.home-dot-hit::after \{\s*opacity: 1;/);
    expect(css).toMatch(/\.home-dot \{\s*--dot: 48px;/);
  });

  it("wears pink for the hold only: the story's ring stays thin and Ink, and the hold never shows it", () => {
    const story = css.match(/^\.home-dot::before \{([^}]*)\}/m)![1];
    expect(story).toContain("inset: -6px;");
    expect(story).toContain("conic-gradient(var(--fg) calc(var(--progress, 0) * 1turn), color-mix(in srgb, var(--fg) 14%, transparent) 0)");
    expect(story).toContain("mask: radial-gradient(farthest-side, transparent calc(100% - 2.5px), var(--fg) calc(100% - 2px));");
    const hold = source.slice(source.indexOf("const holdStep"), source.indexOf("const onDown"));
    expect(hold).toContain('setProperty("--held"');
    expect(hold).not.toMatch(/--progress|dataset\.ring/);
    // It goes by how full the ring is, not by the finger, so the pink lasts through the drain.
    expect(hold).toContain('if (held > 0) el.dataset.held = "on";');
  });

  it("ignores a mouse, and a page that has already scrolled", () => {
    expect(source).toContain('if (following || event.pointerType === "mouse" || scrollY > 60) return;');
  });
});
