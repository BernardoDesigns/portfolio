import { expect, waitFor } from "storybook/test";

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

// The editor draws no ring (Bernardo, Dec 15, 2026). What each kind of control shows with focus instead:
type Token = "--fg" | "--ground";

// A field is a line: 1px at rest, 2px with focus, and nothing on its other three sides.
export function expectFocusLine(el: HTMLElement, focused: HTMLElement = el) {
  const style = getComputedStyle(el);
  expect(focused).toHaveFocus();
  expect(style.outlineStyle).toBe("none");
  expect([style.borderTopWidth, style.borderRightWidth, style.borderBottomWidth, style.borderLeftWidth]).toEqual(["0px", "0px", "2px", "0px"]);
  expect(style.borderBottomColor).toBe(style.color);
}

// An inner pill thickens its own outline to 2px, inward.
export function expectFocusPill(el: HTMLElement, token: Token) {
  expectFocusRing(el, el, token as "--fg");
  expect(getComputedStyle(el).outlineOffset).toBe("-2px");
}

// A row or an icon control trades its two colors, as it does under the pointer: `fill` is the token behind it.
export function expectFocusTrade(el: HTMLElement, fill: Token) {
  const style = getComputedStyle(el);
  expect(el).toHaveFocus();
  expect(style.backgroundColor).toBe(tokenColor(fill));
  expect(style.color).toBe(tokenColor(fill === "--fg" ? "--ground" : "--fg"));
}

// A bar control draws the underscore it has under the pointer.
export async function expectFocusUnderscore(el: HTMLElement) {
  expect(el).toHaveFocus();
  expect(getComputedStyle(el).outlineStyle).toBe("none");
  await waitFor(() => expect(getComputedStyle(el.querySelector(".editor-label")!, "::after").transform).toBe("matrix(1, 0, 0, 1, 0, 0)"));
}
