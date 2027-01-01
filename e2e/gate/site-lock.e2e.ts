import fs from "node:fs";
import path from "node:path";
import { expect, test, type Browser, type Page } from "@playwright/test";
import { hashPassword } from "../../lib/auth/password";
import { fsLockedStore } from "../../lib/stores/fs";
import { LOCKED_DIR, PUBLISH_ROOT, TEST_PASSWORD, THROWAWAY } from "./playwright.config";
import { chip, homeTurn, pageTools, pastSheet } from "./chrome";

/**
 * The whole site's lock (Bernardo, Dec 24, 2026): "Lock whole site…" in home's Page menu asks first, then shows Under
 * construction at every public address but the ones behind the password, with no publish, while the editor still sees everything.
 * It closes the site for every test at once, so this file runs in a project of its own, after all the others
 * (playwright.config.ts), and always leaves the site open.
 */
const MARK = path.join(LOCKED_DIR, "_site-closed");
// The photography page's own lock closes that page for every test, so it is tried here too, and always left open.
const PHOTOS_MARK = path.join(LOCKED_DIR, "_photos-closed");
const PUBLIC = ["/", "/work", "/photography", "/work/sample-field-notes", "/work/sample-clinic-scheduling", "/work/sample-field-notes.rsc", "/work/no-such-case-study"];
const menu = (page: Page) => page.getByRole("menu", { name: "Page menu" });

let giveBack = () => {};
test.beforeEach(async () => {
  test.setTimeout(180_000);
  giveBack = await homeTurn();
  fs.rmSync(MARK, { force: true });
  fs.rmSync(PHOTOS_MARK, { force: true });
});
test.afterEach(() => {
  fs.rmSync(MARK, { force: true });
  fs.rmSync(PHOTOS_MARK, { force: true });
  giveBack();
});

async function signIn(page: Page) {
  await page.goto("/edit/sign-in");
  await page.getByLabel("Password").fill(TEST_PASSWORD);
  await page.getByRole("button", { name: "Start editing" }).click();
  await expect(page).toHaveURL("/edit", { timeout: 10_000 });
  await pastSheet(page);
}

/** What a visitor, with no cookies at all, is answered at each address. */
async function visitor(browser: Browser, paths: string[]) {
  const context = await browser.newContext();
  try {
    const answers = [];
    for (const at of paths) {
      const response = await context.request.get(at, { maxRedirects: 0 });
      const headers = response.headers();
      // Under construction is known by what the proxy sends with it: come back in an hour, and keep no copy.
      answers.push({ at, status: response.status(), closed: headers["retry-after"] === "3600", cache: headers["cache-control"], robots: headers["x-robots-tag"], body: await response.text() });
    }
    return answers;
  } finally {
    await context.close();
  }
}

test("Lock whole site asks first, closes every public page at once with no publish, and Unlock site opens them again", async ({ page, browser }) => {
  await signIn(page);
  for (const { at, status, closed } of await visitor(browser, PUBLIC)) expect([at, status, closed]).toEqual([at, at.endsWith("no-such-case-study") ? 404 : 200, false]);
  // Open, the page has no place on the site for a visitor.
  expect((await visitor(browser, ["/under-construction"]))[0].status).toBe(404);

  const tools = await pageTools(page);
  await expect(tools.getByRole("button", { name: "Page", exact: true })).toBeVisible();
  await tools.getByRole("button", { name: "Page" }).click();
  // Under the password for locked studies, in the same group.
  await expect(menu(page).getByRole("menuitem")).toHaveText(["Set password for hidden pages…", "Lock whole site…", /^Exit edit mode/, "Discard draft…"]);
  await menu(page).getByRole("menuitem", { name: "Lock whole site…" }).click();
  const question = chip(page).getByRole("alertdialog");
  await expect(question).toContainText('Lock the whole site? Right away, every page shows "Under construction" to visitors. Pages you locked with the password still open with it. You still see everything while you\'re signed in.');
  await expect(question.getByRole("button", { name: "Keep it open" })).toBeFocused();
  // Keep it open goes back to the line that asked, and nothing is locked.
  await question.getByRole("button", { name: "Keep it open" }).click();
  await expect(menu(page).getByRole("menuitem", { name: "Lock whole site…" })).toBeFocused();
  expect(fs.existsSync(MARK)).toBe(false);

  await menu(page).getByRole("menuitem", { name: "Lock whole site…" }).click();
  await chip(page).getByRole("alertdialog").getByRole("button", { name: "Lock site" }).click();
  await expect(chip(page).getByRole("status").filter({ hasText: "Site locked" })).toHaveText("Site locked. Visitors see Under construction.", { timeout: 10_000 });
  expect(fs.existsSync(MARK)).toBe(true);
  // Page wears the lock, and says so. Nothing was drafted or published: Publish has nothing to send.
  await expect(tools.getByRole("button", { name: "Page, site locked" })).toBeVisible();
  await expect(tools.getByRole("button", { name: "Page, site locked" }).locator(".editor-site-lock svg")).toBeVisible();

  // Every public address, a private link and an unknown one too, within the 15 seconds a server believes its last answer.
  await expect.poll(async () => (await visitor(browser, ["/"]))[0].closed, { timeout: 25_000, intervals: [1000] }).toBe(true);
  const home = (await visitor(browser, ["/under-construction"]))[0].body;
  for (const { at, status, closed, cache, robots, body } of await visitor(browser, PUBLIC)) {
    expect(closed, at).toBe(true);
    // The proxy asks for 503. Vercel answers with it; `next start`, which serves this run, keeps the static page's 200.
    expect([200, 503], at).toContain(status);
    expect(cache, at).toBe("private, no-store");
    expect(robots, at).toBe("noindex, nofollow");
    // One page at every address (asked for as data, it is that page's data), and nothing of the site in it.
    if (!at.endsWith(".rsc")) expect(body.length, at).toBe(home.length);
    expect(body, at).not.toContain("field notes app");
    expect(body, at).not.toContain("home-index");
    expect(body, at).not.toContain("Selected work");
  }
  // The sitemap lists the site's pages, so its address is closed with them: Under construction, and no list. The
  // proxy asks for 503 here too, and `next start` keeps the static page's 200 (docs/specs/seo.md, gap 2).
  const [listed] = await visitor(browser, ["/sitemap.xml"]);
  expect([listed.closed, listed.cache, listed.robots]).toEqual([true, "private, no-store", "noindex, nofollow"]);
  expect([200, 503]).toContain(listed.status);
  expect(listed.body.length).toBe(home.length);
  expect(listed.body).not.toContain("<urlset");
  expect(listed.body).not.toContain("<loc>");
  // Under construction names no address of its own, and carries no structured data.
  expect(home).toContain("<title>Under construction | Bernardo Garcia</title>");
  expect(home).not.toContain('rel="canonical"');
  expect(home).not.toContain("ld+json");
  // robots.txt names no page, and a crawler has to be able to read it: it answers as ever.
  const [robots] = await visitor(browser, ["/robots.txt"]);
  expect([robots.status, robots.closed]).toEqual([200, false]);
  expect(robots.body).toContain("Sitemap: https://bernardodesigns.com/sitemap.xml");
  // The editor, signed in, still gets the sitemap.
  const own = await page.request.get("/sitemap.xml");
  expect([own.status(), own.headers()["retry-after"]]).toEqual([200, undefined]);
  expect(await own.text()).toContain("<loc>https://bernardodesigns.com/work/sample-field-notes</loc>");

  // The way in from the locked page itself: a finger held still on the print fills the ring, then sign-in opens. A finger
  // that moves is rubbing the print, and opens nothing.
  const phone = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true });
  try {
    const locked = await phone.newPage();
    await locked.goto("/work");
    const print = locked.locator(".build-print");
    await expect(locked.locator(".build-room[data-ready]")).toBeVisible({ timeout: 15_000 });
    // The one way on from here, on a phone too: the camera, to the photography page, which the password can open.
    await expect(locked.locator(".build > header").getByRole("link", { name: "Photography" })).toHaveAttribute("href", "/photography");
    await expect(locked.locator(".build > header").getByRole("link", { name: "Contact" })).toBeVisible();
    const finger = (type: string, dx = 0) =>
      print.evaluate(
        (el, [type, dx]) => {
          const box = el.getBoundingClientRect();
          el.dispatchEvent(new PointerEvent(type as string, { bubbles: true, pointerId: 7, pointerType: "touch", isPrimary: true, clientX: box.left + box.width / 2 + (dx as number), clientY: box.top + box.height / 2 }));
        },
        [type, dx] as const,
      );
    await finger("pointerdown");
    for (let dx = 12; dx <= 240; dx += 12) {
      await finger("pointermove", dx);
      await locked.waitForTimeout(100);
    }
    await finger("pointerup", 240);
    await expect(locked.locator(".build-hold")).not.toHaveAttribute("data-held", "on");
    expect(new URL(locked.url()).pathname).toBe("/work");
    await finger("pointerdown");
    await expect(locked.locator(".build-hold")).toHaveAttribute("data-held", "on");
    await expect(locked).toHaveURL(/\/edit\/sign-in/, { timeout: 10_000 });
    await expect(locked.getByLabel("Password")).toBeVisible();
  } finally {
    await phone.close();
  }

  // The way in stays open, and so do the files the page needs.
  const [signInPage, print] = await visitor(browser, ["/edit/sign-in", "/fingerprint-mark.webp"]);
  expect([signInPage.status, signInPage.closed]).toEqual([200, false]);
  expect([print.status, print.closed]).toEqual([200, false]);

  // The editor still sees the site as it is, and the lock follows to every edit page.
  await page.goto("/");
  await expect(page.locator(".home-index")).toBeVisible();
  await page.goto(`/edit/work/${THROWAWAY.hidden}`);
  await expect((await pageTools(page)).getByRole("button", { name: "Page, site locked" })).toBeVisible({ timeout: 15_000 });
  // A study cannot unlock the site: its menu says so in one line, which goes to home's editor, where the switch is.
  await (await pageTools(page)).getByRole("button", { name: "Page, site locked" }).click();
  await menu(page).getByRole("menuitem", { name: "Site locked. Unlock from home" }).click();
  await expect(page).toHaveURL("/edit");

  // Unlock is one press, and asks nothing.
  await page.goto("/edit");
  const again = await pageTools(page);
  await again.getByRole("button", { name: "Page, site locked" }).click();
  // The open menu turns Page's caret over, and only the caret: the lock stays upright.
  await expect(menu(page).getByRole("menuitem", { name: "Unlock site" })).toBeVisible();
  expect(await again.locator(".editor-site-lock svg").evaluate((svg) => getComputedStyle(svg).transform)).toBe("none");
  await menu(page).getByRole("menuitem", { name: "Unlock site" }).click();
  await expect(chip(page).getByRole("status").filter({ hasText: "Site unlocked" })).toHaveText("Site unlocked. Visitors are back in.", { timeout: 10_000 });
  expect(fs.existsSync(MARK)).toBe(false);
  await expect(again.getByRole("button", { name: "Page", exact: true })).toBeVisible();
  await expect.poll(async () => (await visitor(browser, ["/"]))[0].closed, { timeout: 25_000, intervals: [1000] }).toBe(false);
  for (const { at, status, closed } of await visitor(browser, PUBLIC)) expect([at, status, closed]).toEqual([at, at.endsWith("no-such-case-study") ? 404 : 200, false]);
  // And the sitemap is a list again.
  const [back] = await visitor(browser, ["/sitemap.xml"]);
  expect([back.status, back.closed, back.body.includes("<urlset")]).toEqual([200, false, true]);
});

test("a public study locked in the private store leaves the sitemap at once, with no build, and is back when the store lets it go", async ({ browser }) => {
  // A sample the build shows to everyone. Locking it closes its page for every test, so it is tried here, alone.
  const SLUG = "sample-clinic-scheduling";
  const LOC = `<loc>https://bernardodesigns.com/work/${SLUG}</loc>`;
  const listing = async () => (await visitor(browser, ["/sitemap.xml"]))[0].body;
  expect(await listing()).toContain(LOC);
  const locked = fsLockedStore(LOCKED_DIR);
  const doc = JSON.parse(fs.readFileSync(path.join(PUBLISH_ROOT, "content", `${SLUG}.json`), "utf8"));
  await locked.commit({ slug: SLUG, doc, expect: null, media: [], readMedia: async () => null });
  try {
    // The build's files and its site.json still call it public: only the store knows, and the sitemap asks it each time.
    const body = await listing();
    expect(body).toContain("<urlset");
    expect(body).not.toContain(SLUG);
    // Nothing else leaves with it.
    expect(body).toContain("<loc>https://bernardodesigns.com/work/sample-field-notes</loc>");
    expect(body).toContain("<loc>https://bernardodesigns.com/photography</loc>");
  } finally {
    await locked.remove(SLUG);
  }
  expect(await listing()).toContain(LOC);
});

test("Hide this page puts photography behind the studies' password at once: the link says it is hidden and leads to the password, a right one lands on the page, and Show this page opens it again", async ({ page, browser }) => {
  const PASSWORD = "e2e-photos-password";
  await fsLockedStore(LOCKED_DIR).setPassword(await hashPassword("e2e-an-older-password"));
  await signIn(page);
  await page.goto("/edit/photography");
  const tools = await pageTools(page);
  await tools.getByRole("button", { name: "Page" }).click();
  await expect(menu(page).getByRole("menuitem")).toHaveText(["Set password for hidden pages…", "Hide this page…", /^Exit edit mode/, "Discard draft…"]);
  // Every line opens with its mark.
  expect(await menu(page).getByRole("menuitem").evaluateAll((items) => items.every((item) => item.firstElementChild?.tagName === "svg"))).toBe(true);
  // The one password for hidden pages is set from here in home's words (Bernardo, Dec 31, 2026), and it is the one a
  // visitor then needs: the older one is replaced.
  await menu(page).getByRole("menuitem", { name: "Set password for hidden pages…" }).click();
  const dialog = page.getByRole("dialog", { name: "Set password for hidden pages" });
  await expect(dialog).toContainText("A new one replaces the old one right away");
  await dialog.getByLabel("New password").fill(PASSWORD);
  await dialog.getByRole("button", { name: "Save password" }).click();
  await expect(dialog).toHaveCount(0, { timeout: 10_000 });
  await tools.getByRole("button", { name: "Page" }).click();
  // It asks first, and says who else the password lets in.
  await menu(page).getByRole("menuitem", { name: "Hide this page…" }).click();
  const question = chip(page).getByRole("alertdialog");
  await expect(question).toContainText("Hide the photography page? Right away, visitors need the password to see it or any photo on it. The same password opens your locked case studies.");
  await question.getByRole("button", { name: "Keep it showing" }).click();
  expect(fs.existsSync(PHOTOS_MARK)).toBe(false);
  await menu(page).getByRole("menuitem", { name: "Hide this page…" }).click();
  await chip(page).getByRole("alertdialog").getByRole("button", { name: "Hide page" }).click();
  await expect(chip(page).getByRole("status").filter({ hasText: "Photography hidden" })).toHaveText("Photography hidden. Visitors need the password.", { timeout: 10_000 });
  expect(fs.existsSync(PHOTOS_MARK)).toBe(true);
  // A hidden page is sent by its link: the menu now has Copy link, and the bar says it copied.
  await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
  await tools.getByRole("button", { name: "Page" }).click();
  await expect(menu(page).getByRole("menuitem")).toHaveText(["Set password for hidden pages…", "Show this page", "Copy link", /^Exit edit mode/, "Discard draft…"]);
  await menu(page).getByRole("menuitem", { name: "Copy link" }).click();
  await expect(chip(page).getByRole("status").filter({ hasText: "Link copied" })).toHaveText("Link copied.");
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(new URL("/photography", page.url()).href);

  // A visitor, within the 15 seconds a server believes its last answer: the page and its later pages ask for the password.
  const gated = async (at: string) => {
    const [answer] = await visitor(browser, [at]);
    return answer.body.includes("<title>Photography") && answer.body.includes("Page hidden") && answer.body.includes('href="?password=1"') && !answer.body.includes("photography-sentence") && answer.cache === "private, no-store" && answer.robots === "noindex, nofollow";
  };
  await expect.poll(() => gated("/photography"), { timeout: 25_000, intervals: [1000] }).toBe(true);
  expect(await gated("/photography/2")).toBe(true);
  // Hidden, the page is told to no search engine: it leaves the sitemap, which asks the store each time, and the page
  // that asks for the password names no address and says nothing of the photographs.
  const listing = async () => (await visitor(browser, ["/sitemap.xml"]))[0].body;
  expect(await listing()).toContain("<loc>https://bernardodesigns.com/work</loc>");
  expect(await listing()).not.toContain("https://bernardodesigns.com/photography");
  for (const at of ["/photography", "/photography/2"]) {
    const [{ body }] = await visitor(browser, [at]);
    expect(body, at).toContain("<title>Photography | Bernardo Garcia</title>");
    expect(body, at).not.toContain('rel="canonical"');
    expect(body, at).not.toContain("Photographs by Bernardo Garcia");
    expect(body, at).not.toContain("ld+json");
  }
  // The rest of the site is as it was, and the address the locked page is sent to is no address.
  for (const { at, status, closed } of await visitor(browser, ["/", "/work"])) expect([at, status, closed]).toEqual([at, 200, false]);
  expect((await visitor(browser, ["/photography/~1"]))[0].status).toBe(404);

  const context = await browser.newContext();
  try {
    const visit = await context.newPage();
    await visit.goto("/photography");
    // First the 404's cousin, which says the page is hidden and leads to the password dialog at the same address.
    await expect(visit.getByRole("heading", { level: 1 })).toHaveText("Oopsie Page hidden");
    await visit.getByRole("link", { name: "Enter password" }).click();
    await expect(visit).toHaveURL("/photography?password=1");
    await expect(visit.getByRole("heading", { level: 1, name: "Private photographs" })).toBeVisible();
    await expect(visit.locator("main.photography, nav, footer")).toHaveCount(0);
    await visit.getByLabel("Password").fill("not-the-password");
    await visit.getByRole("button", { name: "Open photographs" }).click();
    await expect(visit.locator("#study-password-error")).toHaveText("That password didn't work.", { timeout: 15_000 });
    await expect(visit).toHaveURL("/photography?wrong=1");
    await visit.getByLabel("Password").fill(PASSWORD);
    await visit.getByRole("button", { name: "Open photographs" }).click();
    // In: the page itself, at its own address, and the gate gone.
    await expect(visit.locator("main.photography")).toBeVisible({ timeout: 15_000 });
    await expect(visit).toHaveURL("/photography");
    await expect(visit.locator("main.study-gate")).toHaveCount(0);
  } finally {
    await context.close();
  }

  // The whole site locked on top (Bernardo, Dec 27, 2026: "it lets the entire site be locked but I can still send
  // hidden and un hidden urls with the password to view just that page"): the pages behind the password still ask for
  // it, a locked study too, and everything else is Under construction.
  const STUDY = "e2e-site-lock-locked";
  const locked = fsLockedStore(LOCKED_DIR);
  const sample = JSON.parse(fs.readFileSync(path.join(PUBLISH_ROOT, "content", "sample-field-notes.json"), "utf8"));
  const doc = structuredClone({ ...sample, slug: STUDY });
  Object.assign(doc.root.props, { title: "E2E locked under the site lock", hidden: true });
  if (!(await locked.has(STUDY))) await locked.commit({ slug: STUDY, doc, expect: null, media: [], readMedia: async () => null });
  try {
    fs.writeFileSync(MARK, "closed to visitors\n");
    await expect.poll(async () => (await visitor(browser, ["/"]))[0].closed, { timeout: 25_000, intervals: [1000] }).toBe(true);
    expect(await gated("/photography")).toBe(true);
    const [study, open, hidden] = await visitor(browser, [`/work/${STUDY}`, "/work/sample-field-notes", `/work/${THROWAWAY.hidden}`]);
    expect([study.closed, study.body.includes("<title>Private case study"), study.body.includes("Page hidden"), study.cache]).toEqual([false, true, true, "private, no-store"]);
    expect(study.body).not.toContain("E2E locked under the site lock");
    expect([open.closed, hidden.closed]).toEqual([true, true]);
    // With the password: that page, and still nothing else.
    const through = await browser.newContext();
    try {
      const visit = await through.newPage();
      await visit.goto(`/work/${STUDY}`);
      await visit.getByRole("link", { name: "Enter password" }).click();
      await visit.getByLabel("Password").fill(PASSWORD);
      await visit.getByRole("button", { name: "Open case study" }).click();
      await expect(visit.getByRole("heading", { level: 1, name: "E2E locked under the site lock" })).toBeVisible({ timeout: 15_000 });
      await visit.goto("/photography");
      await expect(visit.locator("main.photography")).toBeVisible({ timeout: 15_000 });
      const home = await through.request.get("/", { maxRedirects: 0 });
      expect(home.headers()["retry-after"]).toBe("3600");
    } finally {
      await through.close();
    }
  } finally {
    fs.rmSync(MARK, { force: true });
    await locked.remove(STUDY);
  }
  await expect.poll(async () => (await visitor(browser, ["/"]))[0].closed, { timeout: 25_000, intervals: [1000] }).toBe(false);

  // The editor sees the page as it is, and the menu remembers: Unlock is one press.
  await page.goto("/edit/photography");
  await (await pageTools(page)).getByRole("button", { name: "Page" }).click();
  await menu(page).getByRole("menuitem", { name: "Show this page" }).click();
  await expect(chip(page).getByRole("status").filter({ hasText: "Photography is showing" })).toHaveText("Photography is showing. Anyone can see it.", { timeout: 10_000 });
  expect(fs.existsSync(PHOTOS_MARK)).toBe(false);
  await expect.poll(() => gated("/photography"), { timeout: 25_000, intervals: [1000] }).toBe(false);
  // Showing again, it is back in the sitemap.
  expect((await visitor(browser, ["/sitemap.xml"]))[0].body).toContain("<loc>https://bernardodesigns.com/photography</loc>");
});
