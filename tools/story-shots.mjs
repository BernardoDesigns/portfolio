// Shots of Storybook stories from a static build, with no server: every request is answered from the build folder.
// Run: npx storybook build -o <build>, then node tools/story-shots.mjs <build> <out> <story id>...
// A story id is the address's: blocks-emptyslot--all-four. Each is shot at 1440 and 390, light and dark.
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";

const [build, out, ...stories] = process.argv.slice(2);
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".json": "application/json", ".woff2": "font/woff2", ".png": "image/png", ".webp": "image/webp", ".avif": "image/avif", ".svg": "image/svg+xml", ".jpg": "image/jpeg" };
const ORIGIN = "http://storybook.test";
const sizes = [[1440, 900], [390, 844]];

(async () => {
  fs.mkdirSync(out, { recursive: true });
  const browser = await chromium.launch();
  const failed = [];
  for (const [width, height] of sizes) {
    for (const theme of ["light", "dark"]) {
      const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 2 });
      await context.route("**/*", (route) => {
        const url = new URL(route.request().url());
        if (url.origin !== ORIGIN) return route.abort();
        const file = path.join(build, decodeURIComponent(url.pathname));
        if (!file.startsWith(build) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) return route.fulfill({ status: 404, body: "" });
        return route.fulfill({ status: 200, contentType: TYPES[path.extname(file)] ?? "application/octet-stream", body: fs.readFileSync(file) });
      });
      const page = await context.newPage();
      page.on("pageerror", (error) => failed.push(`${theme} ${width}: ${error.message}`));
      // A story may carry more: id,args=status:unpublished,hover=.editor-chip,view (view: the window alone, not the whole page).
      for (const spec of stories) {
        const [story, ...more] = spec.split(",");
        const option = (name) => more.find((part) => part.startsWith(`${name}=`))?.slice(name.length + 1);
        await page.goto(`${ORIGIN}/iframe.html?id=${story}&viewMode=story&globals=theme:${theme}${option("args") ? `&args=${option("args")}` : ""}`);
        await page.waitForSelector("#storybook-root > *");
        await page.evaluate(() => document.fonts.ready);
        // Room for the play function, whose failure Storybook shows over the story.
        await page.waitForTimeout(1500);
        const error = page.locator(".sb-errordisplay");
        if (await error.isVisible()) failed.push(`${story} ${theme} ${width}: ${(await error.innerText()).trim().slice(0, 300)}`);
        if (option("hover")) await page.hover(option("hover"));
        if (option("click")) await page.click(option("click"));
        if (option("hover") || option("click")) await page.waitForTimeout(600);
        const name = [story.split("--")[1], option("args")?.replace(/[^\w]+/g, "-")].filter(Boolean).join("-");
        await page.screenshot({ path: path.join(out, `${name}-${width}-${theme}.png`), fullPage: !more.includes("view") });
      }
      await context.close();
    }
  }
  await browser.close();
  console.log(failed.length ? `PROBLEMS:\n${failed.join("\n")}` : `${stories.length * 4} shots, no page errors, no failed play.`);
  if (failed.length) process.exit(1);
})();
