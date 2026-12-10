import { expect } from "storybook/test";

// Checks the ring itself: 2px, solid, and the color of the foreground token in the
// theme on screen, never only that some outline exists.
export function expectFocusRing(el: HTMLElement) {
  const probe = document.createElement("span");
  probe.style.color = "var(--fg)";
  document.body.append(probe);
  const token = getComputedStyle(probe).color;
  probe.remove();
  const ring = getComputedStyle(el);
  expect(el).toHaveFocus();
  expect(ring.outlineStyle).toBe("solid");
  expect(ring.outlineWidth).toBe("2px");
  expect(ring.outlineColor).toBe(token);
}
