import { pastSheet } from "./chrome";
import { expect, test, type Frame, type Page } from "@playwright/test";
import { TEST_PASSWORD } from "./playwright.config";

/**
 * The editor canvas draws every block where the public page draws it: same box, same type, so the same gaps between. PRs 181,
 * 183 and 184 each fixed a block whose canvas look had drifted from its page. Read-only: it opens the two sample
 * studies (the tests' own content, which between them use every launch block) and edits nothing.
 */
const SLUGS = ["sample-clinic-scheduling", "sample-field-notes"];
const WIDTHS = [1440, 390];
/** Every leaf a reader sees. Editor chrome (frames, handles, add slots, menus) is skipped in measure(). */
const LEAVES = "h1, h2, h3, h4, p, li, blockquote, img, video, iframe, figcaption, hr, dt, dd, .spacer, .eyebrow, .ba";
/** Sub-pixel rounding only: anything bigger is a block that moved. */
const SLACK = 1;

type Row = { key: string; x: number; y: number; w: number; h: number; type: string };

/**
 * Runs in the page: each leaf of the study's blocks, in document order, placed against the article's left edge and the
 * first block's top. The header stays out: in the editor it carries its own add slots and raw values on purpose.
 */
function measure(leaves: string): Row[] {
  const article = document.querySelector("article") as HTMLElement;
  const left = article.getBoundingClientRect().left;
  const seen = new Map<string, number>();
  // A caption's field keeps its words in a line of its own, which the page does not have: the caption around it is the
  // leaf that is measured (captions.e2e.ts holds that line to the caption's own type).
  const chrome = ".case-header, .editor-surface, .editor-add, .editor-frame, .editor-handle, .editor-pick, .editor-layer, .sr-only, [aria-hidden='true']:not(.spacer), :is(figcaption, .slide-captions) .ProseMirror > p";
  const found = [...article.querySelectorAll<HTMLElement>(leaves)]
    .filter((el) => !el.closest(chrome) && el.getClientRects().length > 0)
    .map((el) => {
      const words = (el.tagName === "IMG" ? el.getAttribute("alt") : el.textContent)?.trim().replace(/\s+/g, " ").slice(0, 28) ?? "";
      const name = `${el.tagName.toLowerCase()}${el.classList.contains("spacer") ? ".spacer" : ""}|${words}`;
      const n = (seen.get(name) ?? 0) + 1;
      seen.set(name, n);
      const box = el.getBoundingClientRect();
      const style = getComputedStyle(el);
      return {
        key: `${name} #${n}`,
        x: box.left - left,
        y: box.top,
        w: box.width,
        h: box.height,
        type: `${style.fontFamily.split(",")[0]} ${style.fontSize}/${style.lineHeight} ${style.fontWeight} ${style.fontStyle}`,
      };
    });
  const top = found[0]?.y ?? 0;
  return found.map((row) => ({ ...row, y: row.y - top }));
}

/** Each difference as one readable line, so a failure names the block and what moved. */
function drift(page: Row[], canvas: Row[]): string[] {
  const out: string[] = [];
  const inCanvas = new Map(canvas.map((r) => [r.key, r]));
  for (const p of page) {
    const c = inCanvas.get(p.key);
    if (!c) {
      out.push(`${p.key}: on the page, missing in the editor`);
      continue;
    }
    for (const side of ["x", "y", "w", "h"] as const) {
      if (Math.abs(p[side] - c[side]) > SLACK) out.push(`${p.key}: ${side} ${p[side].toFixed(1)} on the page, ${c[side].toFixed(1)} in the editor`);
    }
    if (p.type !== c.type) out.push(`${p.key}: type "${p.type}" on the page, "${c.type}" in the editor`);
    inCanvas.delete(p.key);
  }
  for (const key of inCanvas.keys()) out.push(`${key}: in the editor, not on the page`);
  return out;
}

/** Fonts in, and every image that is loading done (lazy ones below the fold never start, so they are not waited on). */
async function settled(target: Page | Frame) {
  await target.evaluate(async () => {
    await document.fonts.ready;
    const loading = [...document.images].filter((img) => !img.complete && img.loading !== "lazy");
    const done = Promise.all(loading.map((img) => new Promise((ok) => {
      img.addEventListener("load", ok, { once: true });
      img.addEventListener("error", ok, { once: true });
    })));
    await Promise.race([done, new Promise((ok) => setTimeout(ok, 5000))]);
  });
}

test.beforeEach(async ({ page }) => {
  await page.goto("/edit/sign-in");
  await page.getByLabel("Password").fill(TEST_PASSWORD);
  await page.getByRole("button", { name: "Start editing" }).click();
  await expect(page).toHaveURL("/edit", { timeout: 10_000 });
  await pastSheet(page);
});

for (const slug of SLUGS) {
  for (const width of WIDTHS) {
    test(`${slug} at ${width}: every block sits in the editor where it sits on the page`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });

      await page.goto(`/work/${slug}`);
      await settled(page);
      const onPage = await page.evaluate(measure, LEAVES);
      expect(onPage.length).toBeGreaterThan(5);

      await page.goto(`/edit/work/${slug}`);
      const canvas = page.frameLocator("iframe").locator("article");
      await expect(canvas).toBeVisible({ timeout: 10_000 });
      const frame = page.frames().find((f) => f !== page.mainFrame() && f.url() !== "about:blank")!;
      // An empty optional field (a section heading's eyebrow) shows as a slot to fill in the editor on purpose. The page
      // leaves it out, so the editor is measured as it will publish: empty slots folded away.
      await frame.addStyleTag({
        content:
          ":is(p, h1, h2, h3, h4, figcaption, dd):has(> [data-placeholder]:empty) { display: none !important; }" +
          // A caption's field with no words in it, the same.
          ":is(figcaption, .slide-captions > p):has(.ProseMirror > p:only-child > br.ProseMirror-trailingBreak:only-child) { display: none !important; }",
      });
      await settled(frame);
      // Puck lays the canvas out a beat after the article appears; measure once two reads agree.
      let inEditor: Row[] = [];
      await expect
        .poll(async () => {
          const before = JSON.stringify(inEditor);
          inEditor = await frame.evaluate(measure, LEAVES);
          return JSON.stringify(inEditor) === before;
        }, { timeout: 10_000, intervals: [250] })
        .toBe(true);

      expect(drift(onPage, inEditor)).toEqual([]);
    });
  }
}

/** Runs in the page: the header's headline and the first paragraph of its summary, the typed one in the editor. */
function headerWidths() {
  const header = document.querySelector(".case-header") as HTMLElement;
  const summary = header.querySelector<HTMLElement>(":scope > p, .tiptap.ProseMirror > p") as HTMLElement;
  const box = (el: Element) => el.getBoundingClientRect();
  return { headline: box(header.querySelector("h1") as HTMLElement).width, summary: box(summary).width, left: box(summary).left - box(header).left };
}

test("the header's summary fills the headline's columns at 1440, on the page and in the editor alike", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`/work/${SLUGS[0]}`);
  await settled(page);
  const onPage = await page.evaluate(headerWidths);
  // The summary runs as wide as the headline over it: no narrower box inside its columns (Bernardo, Dec 18, 2026).
  expect(Math.abs(onPage.summary - onPage.headline), `summary ${onPage.summary}, headline ${onPage.headline}`).toBeLessThanOrEqual(SLACK);

  await page.goto(`/edit/work/${SLUGS[0]}`);
  await expect(page.frameLocator("iframe").locator(".case-header .tiptap.ProseMirror > p").first()).toBeVisible({ timeout: 10_000 });
  const frame = page.frames().find((f) => f !== page.mainFrame() && f.url() !== "about:blank")!;
  await settled(frame);
  await expect
    .poll(async () => {
      const inEditor = await frame.evaluate(headerWidths);
      return Math.abs(inEditor.summary - onPage.summary) <= SLACK && Math.abs(inEditor.left - onPage.left) <= SLACK;
    }, { timeout: 10_000, intervals: [250] })
    .toBe(true);
});
