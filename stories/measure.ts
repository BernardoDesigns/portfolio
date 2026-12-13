import { expect } from "storybook/test";

const READING = ".rich-text :is(p, li), .case-header :is(p, li), .quote blockquote p";
const TOLERANCE = 1;

/** The most characters on any one line of the element's text, found by asking the browser where each character sits. */
function longestLine(el: Element): number {
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  let longest = 0;
  let count = 0;
  let bottom = -Infinity;
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const value = node.textContent ?? "";
    for (let i = 0; i < value.length; i++) {
      const range = document.createRange();
      range.setStart(node, i);
      range.setEnd(node, i + 1);
      const rect = range.getClientRects()[0];
      if (!rect || rect.width === 0) continue;
      if (rect.top >= bottom) {
        count = 0;
        bottom = rect.bottom;
      } else bottom = Math.max(bottom, rect.bottom);
      longest = Math.max(longest, ++count);
    }
  }
  return longest;
}

/** Blocks load lazily, so a full-page shot would show blanks below the fold. Stories load every image first. */
export async function loadAllImages(root: ParentNode) {
  const images = [...root.querySelectorAll("img")];
  for (const img of images) img.loading = "eager";
  await Promise.all(images.map((img) => img.decode().catch(() => undefined)));
}

/** Criterion 6: reading text is at least 16px and no line holds more than 80 characters. */
export function expectReadingLines(root: ParentNode) {
  const texts = [...root.querySelectorAll(READING)];
  expect(texts.length).toBeGreaterThan(0);
  for (const el of texts) {
    expect(parseFloat(getComputedStyle(el).fontSize)).toBeGreaterThanOrEqual(16);
    expect(longestLine(el)).toBeLessThanOrEqual(80);
  }
}

/** The content box of the case study frame: the 12 columns, from the first seam to the last. */
function columns(main: HTMLElement) {
  const box = getComputedStyle(main);
  const left = main.getBoundingClientRect().left + parseFloat(box.paddingLeft);
  return { left, right: main.getBoundingClientRect().right - parseFloat(box.paddingRight) };
}

/** Every element matching `selector` spans all 12 columns, both edges on seams. */
export function expectSpansColumns(main: HTMLElement, selector: string) {
  const { left, right } = columns(main);
  const boxes = [...main.querySelectorAll(selector)];
  expect(boxes.length).toBeGreaterThan(0);
  for (const box of boxes) {
    const rect = box.getBoundingClientRect();
    expect(Math.abs(rect.left - left)).toBeLessThanOrEqual(TOLERANCE);
    expect(Math.abs(rect.right - right)).toBeLessThanOrEqual(TOLERANCE);
  }
}

/** Criterion 17: both edges of every image sit on a seam, or half a gap off one inside a gallery. */
export function expectImagesOnSeams(main: HTMLElement) {
  const box = getComputedStyle(main);
  const left = main.getBoundingClientRect().left + parseFloat(box.paddingLeft);
  const width = main.getBoundingClientRect().width - parseFloat(box.paddingLeft) - parseFloat(box.paddingRight);
  const offSeam = (x: number) => {
    const off = (x - left) % (width / 12);
    return Math.min(off, width / 12 - off);
  };
  const near = (value: number, target: number) => Math.abs(value - target) <= TOLERANCE;

  // The header's cover is the one image that leaves the seams, on purpose, so it is not checked here.
  const loose = [...main.querySelectorAll(".block-image img")];
  expect(loose.length + main.querySelectorAll(".gallery img").length).toBeGreaterThan(0);
  for (const img of loose) {
    const { left: l, right: r } = img.getBoundingClientRect();
    expect(offSeam(l)).toBeLessThanOrEqual(TOLERANCE);
    expect(offSeam(r)).toBeLessThanOrEqual(TOLERANCE);
  }

  for (const gallery of main.querySelectorAll(".gallery")) {
    const half = parseFloat(getComputedStyle(gallery).rowGap) / 2;
    const cells = [...gallery.querySelectorAll("img")].map((img) => img.getBoundingClientRect());
    // An edge with a neighbor beside it is half a gap off its seam. Any edge without one, the first and
    // last of a row, a short last row and a lone image included, sits on a seam.
    cells.forEach((cell, i) => {
      const prev = cells[i - 1];
      const next = cells[i + 1];
      const gapBefore = !!prev && near(prev.top, cell.top);
      const gapAfter = !!next && near(next.top, cell.top);
      expect(offSeam(cell.left)).toBeLessThanOrEqual(gapBefore ? half + TOLERANCE : TOLERANCE);
      expect(offSeam(cell.right)).toBeLessThanOrEqual(gapAfter ? half + TOLERANCE : TOLERANCE);
      if (gapBefore) {
        expect(near(offSeam(cell.left), half)).toBe(true);
        // Two cells side by side are one gap apart, centered on the seam between them.
        expect(near(cell.left - prev.right, half * 2)).toBe(true);
      }
    });
  }
}
