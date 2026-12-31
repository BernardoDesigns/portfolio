// Saves the share card, tools/share-card/card.html, as app/opengraph-image.jpg: 1200 by 630, the card drawn 600 by 315
// and saved at 2x. Run from the repo's root after changing the card, and commit the picture with it:
//
//   node tools/share-card/render.mjs
//
// In a cloud container, borrow its browser: PLAYWRIGHT_BROWSERS_PATH="$(bash tools/cloud-browsers.sh)" in front.
import path from "node:path";
import { pathToFileURL } from "node:url";
import { chromium } from "playwright";

const root = path.resolve(import.meta.dirname, "../..");
const out = process.argv[2] ?? path.join(root, "app/opengraph-image.jpg");

// The card reads the site's fonts and files from disk, and a mask from disk needs this switch.
const browser = await chromium.launch({ args: ["--allow-file-access-from-files"] });
try {
  const page = await browser.newPage({ viewport: { width: 600, height: 315 }, deviceScaleFactor: 2 });
  const failed = [];
  page.on("requestfailed", (request) => failed.push(request.url()));
  await page.goto(pathToFileURL(path.join(root, "tools/share-card/card.html")).href);
  await page.evaluate(() => document.fonts.ready);
  const drawn = await page.evaluate(async () => {
    const box = (selector) => document.querySelector(selector).getBoundingClientRect();
    const name = document.createRange();
    name.selectNodeContents(document.querySelector(".name"));
    const logo = document.querySelector(".logo");
    await logo.decode();
    return {
      anton: document.fonts.check('76px "Anton"'),
      name: Math.round(name.getBoundingClientRect().width),
      slab: Math.round(box(".slab").width),
      logo: logo.naturalWidth,
    };
  });
  // A picture saved with a missing file or a stand-in font would look almost right: stop instead.
  if (failed.length) throw new Error(`share card: could not load ${failed.join(", ")}`);
  if (!drawn.anton || !drawn.logo) throw new Error(`share card: the font or the logo did not load (${JSON.stringify(drawn)})`);
  if (drawn.name !== drawn.slab) throw new Error(`share card: the slab is ${drawn.slab}px and the name ${drawn.name}px; set .slab's width to the name's`);
  // A JPEG, because the grain makes a PNG of it close to 1 MB and some apps drop a heavy preview picture.
  await page.screenshot({ path: out, type: "jpeg", quality: 90 });
  console.log(`share card: ${out}`);
} finally {
  await browser.close();
}
