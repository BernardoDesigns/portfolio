// Checks the case-open move on a real route change, against a running build of the site.
//   node tools/check-case-open.mjs http://localhost:3000
// For / and /work: clicks the second index row, records each document.startViewTransition call and its types, and
// samples the headline's opacity and translate around 500ms and after it settles. Exits 1 when a check fails.
import { chromium } from "@playwright/test";

const base = (process.argv[2] ?? "http://localhost:3000").replace(/\/$/, "");
const browser = await chromium.launch();
let failed = false;

for (const from of ["/", "/work"]) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  await page.addInitScript(() => {
    window.__vt = [];
    const start = Document.prototype.startViewTransition;
    if (!start) return;
    Document.prototype.startViewTransition = function (arg) {
      const types = arg && typeof arg === "object" && "types" in arg ? [...arg.types] : [];
      window.__vt.push({ at: performance.now(), types });
      return start.call(this, arg);
    };
  });
  await page.goto(base + from);
  const row = page.locator(".index-row").nth(1);
  await row.scrollIntoViewIfNeeded();
  await page.waitForTimeout(800); // let the prefetch land
  const href = await row.getAttribute("href");
  await row.click();
  const sample = () =>
    page.evaluate(() => {
      const h1 = document.querySelector(".case-header > h1");
      if (!h1) return null;
      const s = getComputedStyle(h1);
      return { opacity: Number(s.opacity), translate: s.translate, vt: !!document.activeViewTransition };
    });
  await page.waitForTimeout(500);
  const mid = await sample();
  await page.waitForTimeout(1200);
  const end = await sample();
  const calls = await page.evaluate(() => window.__vt);
  const url = new URL(page.url()).pathname;
  const typed = calls.some((c) => c.types.includes("case-open"));
  const moving = mid && mid.vt && mid.opacity < 1 && mid.translate !== "none";
  const settled = end && end.opacity === 1 && (end.translate === "none" || end.translate === "0px");
  const ok = url === href && typed && moving && settled;
  if (!ok) failed = true;
  console.log(JSON.stringify({ from, to: url, ok, calls, mid, end }));
  await page.close();
}

await browser.close();
process.exit(failed ? 1 : 0);
