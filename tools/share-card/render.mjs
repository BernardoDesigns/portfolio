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
  // The print's ink, read from the pixels right of the name: as far from the name as from the card's right edge.
  const ink = await page.evaluate(async (nameRight) => {
    const shot = document.createElement("canvas");
    const mark = document.querySelector(".print");
    const box = mark.getBoundingClientRect();
    const image = new Image();
    image.src = getComputedStyle(mark).maskImage.slice(5, -2);
    await image.decode();
    shot.width = Math.round(box.width);
    shot.height = Math.round(box.height);
    const pen = shot.getContext("2d");
    // As the mask draws it: whole, in the middle of its box.
    const scale = Math.min(shot.width / image.naturalWidth, shot.height / image.naturalHeight);
    const [wide, tall] = [image.naturalWidth * scale, image.naturalHeight * scale];
    pen.drawImage(image, (shot.width - wide) / 2, (shot.height - tall) / 2, wide, tall);
    const { data } = pen.getImageData(0, 0, shot.width, shot.height);
    let left = shot.width;
    let right = 0;
    for (let y = 0; y < shot.height; y++) {
      for (let x = 0; x < shot.width; x++) {
        if (data[(y * shot.width + x) * 4 + 3] > 128) {
          left = Math.min(left, x);
          right = Math.max(right, x + 1);
        }
      }
    }
    return { fromName: box.left + left - nameRight, fromEdge: innerWidth - (box.left + right) };
  }, 36 + drawn.name);
  if (Math.abs(ink.fromName - ink.fromEdge) > 1) throw new Error(`share card: the print is ${ink.fromName}px from the name and ${ink.fromEdge}px from the edge; move .print until they match`);
  // A JPEG, because the grain makes a PNG of it close to 1 MB and some apps drop a heavy preview picture.
  await page.screenshot({ path: out, type: "jpeg", quality: 90 });
  console.log(`share card: ${out}`);
} finally {
  await browser.close();
}
