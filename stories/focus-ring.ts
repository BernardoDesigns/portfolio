import { expect } from "storybook/test";

// A token's color as the browser computes it in the theme on screen.
export function tokenColor(token: string) {
  const probe = document.createElement("span");
  probe.style.color = `var(${token})`;
  document.body.append(probe);
  const color = getComputedStyle(probe).color;
  probe.remove();
  return color;
}

// Checks the ring itself: 2px, solid, and the color of a token in the theme on screen,
// never only that some outline exists. The token is the foreground token, except where a control sits on
// an Ink fill and the ring is drawn in --ground (the editor bar), or on Marking pink and it is Ink.
// The ring can sit on a part drawn for the focused control (a slider's grip): pass the control as `focused`.
export function expectFocusRing(el: HTMLElement, focused: HTMLElement = el, token: "--fg" | "--ground" | "--color-ink" = "--fg") {
  const expected = tokenColor(token);
  const ring = getComputedStyle(el);
  expect(focused).toHaveFocus();
  expect(ring.outlineStyle).toBe("solid");
  expect(ring.outlineWidth).toBe("2px");
  expect(ring.outlineColor).toBe(expected);
}
