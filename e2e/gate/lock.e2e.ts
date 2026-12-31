import fs from "node:fs";
import path from "node:path";
import { expect, test, type APIRequestContext, type Page } from "@playwright/test";
import sharp from "sharp";
import { hashPassword } from "../../lib/auth/password";
import { fsLockedStore } from "../../lib/stores/fs";
import { chip, drafted, rowPick, homeTurn, pageTools, status, pastSheet } from "./chrome";
import { LOCKED_DIR, PUBLISH_ROOT, TEST_PASSWORD } from "./playwright.config";

// Two throwaway locked studies, in the run's own private folder and nowhere else: not in the build, not in the
// published folder. The password is for this run only.
const FIRST = "e2e-throwaway-locked";
const SECOND = "e2e-throwaway-locked-two";
const TITLES: Record<string, string> = { [FIRST]: "E2E locked study, never to be seen", [SECOND]: "E2E second locked study" };
const PASSWORD = "e2e-lock-password";
const IMAGE = `${"e2e0".repeat(6)}.webp`;
const WRONG = "That password didn't work.";

test.describe.configure({ mode: "serial" });

test.beforeAll(async () => {
  const locked = fsLockedStore(LOCKED_DIR);
  if (await locked.has(FIRST)) return;
  const image = await sharp({ create: { width: 800, height: 500, channels: 3, background: "#335577" } }).webp().toBuffer();
  const sample = JSON.parse(fs.readFileSync(path.join(PUBLISH_ROOT, "content", "sample-field-notes.json"), "utf8"));
  for (const slug of [FIRST, SECOND]) {
    const doc = structuredClone({ ...sample, slug });
    Object.assign(doc.root.props, { title: TITLES[slug], hidden: true, seo: { ...doc.root.props.seo, title: "" } });
    doc.content.push({ type: "Image", props: { id: "own-picture", image: { src: `/media/${slug}/${IMAGE}`, alt: "", width: 800, height: 500 }, size: "inline" } });
    await locked.commit({ slug, doc, expect: null, media: [IMAGE], readMedia: async () => image });
  }
  await locked.setPassword(await hashPassword(PASSWORD));
});

const form = (page: Page) => page.locator("form").filter({ has: page.getByLabel("Password") });
const open = (page: Page) => form(page).getByRole("button", { name: "Open case study" });
/** The password page stands alone: nothing of a case study's layout (its main, the site bar, the footer) is around it. */
async function gateAlone(page: Page) {
  await expect(page.locator("main.study-gate")).toBeVisible();
  await expect(page.locator("main.case-study, nav, footer")).toHaveCount(0);
}
/** The study in its whole layout, with the password page gone. */
async function studyInLayout(page: Page) {
  await expect(page.locator("main.case-study")).toBeVisible();
  await expect(page.locator("nav").first()).toBeVisible();
  await expect(page.locator("footer.case-foot")).toBeVisible();
  await expect(page.locator("main.study-gate")).toHaveCount(0);
}

test("a locked study asks for the password, and its page gives nothing of it away", async ({ page, request }) => {
  const response = await request.get(`/work/${FIRST}`);
  expect(response.status()).toBe(200);
  expect(response.headers()["cache-control"]).toBe("private, no-store");
  expect(response.headers()["x-robots-tag"]).toBe("noindex, nofollow");
  // View source: no title, no image name, in the HTML or the data sent along with it.
  // First the page that says it is hidden (Bernardo, Dec 27, 2026), then, by its link, the password dialog.
  const hidden = await response.text();
  expect(hidden).toContain("Page hidden");
  expect(hidden).toContain('href="?password=1"');
  expect(hidden).not.toContain('type="password"');
  for (const secret of [...Object.values(TITLES), IMAGE]) expect(hidden).not.toContain(secret);
  const source = await (await request.get(`/work/${FIRST}?password=1`)).text();
  expect(source).toContain('type="password"');
  expect(source).toContain("<title>Private case study");
  expect(source).toMatch(/<meta name="robots" content="noindex, nofollow"/);
  for (const secret of [...Object.values(TITLES), IMAGE]) expect(source).not.toContain(secret);
  // The same for what the router fetches on a client navigation.
  const flight = await request.get(`/work/${FIRST}`, { headers: { rsc: "1" } });
  expect(flight.headers()["cache-control"]).toBe("private, no-store");
  for (const secret of [...Object.values(TITLES), IMAGE]) expect(await flight.text()).not.toContain(secret);

  await page.goto(`/work/${FIRST}`);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Oopsie Page hidden");
  await expect(page.getByText(TITLES[FIRST])).toHaveCount(0);
  await page.getByRole("link", { name: "Enter password" }).click();
  await expect(page).toHaveURL(`/work/${FIRST}?password=1`);
  await expect(page.getByRole("heading", { level: 1, name: "Private case study" })).toBeVisible();
  await expect(page.getByRole("link", { name: "See other work" })).toHaveAttribute("href", "/");
  await gateAlone(page);
  await expect(form(page).getByLabel("Password")).toBeVisible();
  await expect(page.getByText(TITLES[FIRST])).toHaveCount(0);

  // Its image is refused, a slug that doesn't exist is still a real 404, and so is the address the proxy uses inside.
  expect((await request.get(`/media/${FIRST}/${IMAGE}`)).status()).toBe(401);
  expect((await request.get("/work/e2e-no-such-study")).status()).toBe(404);
  expect((await request.get(`/work/~${FIRST}`)).status()).toBe(404);
  // An ordinary public study is untouched.
  const open = await request.get("/work/sample-field-notes");
  expect(open.status()).toBe(200);
  expect(await open.text()).not.toContain('type="password"');
});

test("wrong is refused, right shows it, and the second locked study then opens without asking", async ({ page }) => {
  await page.goto(`/work/${FIRST}?password=1`);
  await form(page).getByLabel("Password").fill("not the password");
  await open(page).click();
  await expect(page).toHaveURL(`/work/${FIRST}?wrong=1`, { timeout: 10_000 });
  await expect(form(page).getByRole("alert")).toHaveText(WRONG);
  await gateAlone(page);
  await expect(page.getByText(TITLES[FIRST])).toHaveCount(0);
  expect((await page.context().cookies()).some((c) => c.name === "study_visitor")).toBe(false);
  // The wrong try is counted in the visitors' own cookie, not the editor's.
  const cookies = await page.context().cookies();
  expect(cookies.find((c) => c.name === "study_throttle")).toMatchObject({ httpOnly: true, path: "/" });
  expect(cookies.some((c) => c.name === "edit_throttle")).toBe(false);
  expect((await page.request.get(`/media/${FIRST}/${IMAGE}`)).status()).toBe(401);

  await form(page).getByLabel("Password").fill(PASSWORD);
  await open(page).click();
  await expect(page).toHaveURL(`/work/${FIRST}`, { timeout: 10_000 });
  await expect(page.getByRole("heading", { level: 1, name: TITLES[FIRST] })).toBeVisible();
  await expect(page.locator('input[type="password"]')).toHaveCount(0);
  // The redirect swapped the whole layout in, not only the page inside the password page's bare one.
  await studyInLayout(page);
  await expect(page).toHaveTitle(new RegExp(TITLES[FIRST]));
  const [visitor] = (await page.context().cookies()).filter((c) => c.name === "study_visitor");
  expect(visitor).toMatchObject({ httpOnly: true, secure: true, sameSite: "Lax", path: "/" });
  expect(await page.evaluate(() => document.cookie)).not.toContain("study_visitor");
  // The password opens studies, not the editor.
  expect((await page.request.get("/api/edit/session")).status()).toBe(401);

  // Unlocked, the page is still private to this browser and out of search.
  const unlocked = await page.request.get(`/work/${FIRST}`);
  expect(unlocked.headers()["cache-control"]).toBe("private, no-store");
  expect(unlocked.headers()["x-robots-tag"]).toBe("noindex, nofollow");
  expect(await unlocked.text()).toContain(TITLES[FIRST]);

  // Its image is served now, to this browser only and never stored.
  const image = await page.request.get(`/media/${FIRST}/${IMAGE}`);
  expect(image.status()).toBe(200);
  expect(image.headers()["content-type"]).toBe("image/webp");
  expect(image.headers()["cache-control"]).toBe("private, no-store");
  // A block's picture loads when it nears the window.
  await page.locator(`img[src*="${IMAGE.slice(0, 24)}"], img[srcset*="${IMAGE.slice(0, 24)}"]`).first().scrollIntoViewIfNeeded();
  await expect.poll(() => page.locator(`img[src*="${IMAGE.slice(0, 24)}"], img[srcset*="${IMAGE.slice(0, 24)}"]`).first().evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);

  // The second locked study: no password asked.
  await page.goto(`/work/${SECOND}`);
  await expect(page.getByRole("heading", { level: 1, name: TITLES[SECOND] })).toBeVisible();
  await expect(page.locator('input[type="password"]')).toHaveCount(0);
  expect((await page.request.get(`/media/${SECOND}/${IMAGE}`)).status()).toBe(200);

  // Nothing but a locked study's images: a draft's upload stays the editor's.
  expect((await page.request.get(`/media/sample-field-notes/${IMAGE}`)).status()).toBe(404);
});

test("the password page works without JavaScript", async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  // The page that says it is hidden leads to the dialog by a plain link: no script needed.
  await page.goto(`/work/${SECOND}`);
  await page.getByRole("link", { name: "Enter password" }).click();
  await form(page).getByLabel("Password").fill("not the password");
  await open(page).click();
  await expect(page).toHaveURL(`/work/${SECOND}?wrong=1`, { timeout: 10_000 });
  await expect(page.getByText(WRONG)).toBeVisible();
  await gateAlone(page);
  await form(page).getByLabel("Password").fill(PASSWORD);
  await open(page).click();
  await expect(page.getByRole("heading", { level: 1, name: TITLES[SECOND] })).toBeVisible({ timeout: 10_000 });
  await studyInLayout(page);
  await context.close();
});

test("a new password signs every visitor out", async ({ page }) => {
  await page.goto(`/work/${FIRST}?password=1`);
  await form(page).getByLabel("Password").fill(PASSWORD);
  await open(page).click();
  await expect(page.getByRole("heading", { level: 1, name: TITLES[FIRST] })).toBeVisible({ timeout: 10_000 });

  await fsLockedStore(LOCKED_DIR).setPassword(await hashPassword("e2e-lock-password-changed"));
  await page.goto(`/work/${FIRST}`);
  await expect(page.getByRole("link", { name: "Enter password" })).toBeVisible();
  await expect(page.getByText(TITLES[FIRST])).toHaveCount(0);
  expect((await page.request.get(`/media/${FIRST}/${IMAGE}`)).status()).toBe(401);
  // Put back, so a re-run of this file against the same folder starts where it expects to.
  await fsLockedStore(LOCKED_DIR).setPassword(await hashPassword(PASSWORD));
});

// The lock itself, through the editor's own UI, on throwaway studies seeded into the run's fake repo folder.
const UI = "e2e-throwaway-lock-ui";
const TOUCH = "e2e-throwaway-lock-touch";
const LISTED = "e2e-throwaway-lock-listed";
const UI_TITLES: Record<string, string> = { [UI]: "E2E lock through the editor", [TOUCH]: "E2E lock by touch", [LISTED]: "E2E locked and listed" };
// Words only a study's body and private fields hold: never in the public repo once it is locked.
const BODY_MARK = "e2e-body-only-marker";
const siteJson = () => fs.readFileSync(path.join(PUBLISH_ROOT, "site.json"), "utf8");
const cardOf = (slug: string) => (JSON.parse(siteJson()).locked ?? []).find((card: { slug: string }) => card.slug === slug);
const UI_PASSWORD = "e2e-ui-lock-password";
const repoFile = (slug: string) => path.join(PUBLISH_ROOT, "content", `${slug}.json`);
const repoMedia = (slug: string) => path.join(PUBLISH_ROOT, "media", slug);
const privateFile = (slug: string) => path.join(LOCKED_DIR, `${slug}.json`);
const privateMedia = (slug: string) => path.join(LOCKED_DIR, "_media", slug, IMAGE);
const settingsFile = path.join(LOCKED_DIR, "_settings.json");
const row = (page: Page, slug: string) => page.locator("li.index-edit-row", { has: page.locator(`a[href="/edit/work/${slug}"]`) });
/** The lock a locked row wears in front of its arrow. */
const lockMark = (page: Page, slug: string) => row(page, slug).locator(".index-mark");
/** The lock line of a row's menu: it locks an open study and unlocks a locked one. */
const pressLock = (page: Page, slug: string) => rowPick(page, row(page, slug), /^(Lock behind|Remove) the password$/);
const dialog = (page: Page) => page.getByRole("dialog", { name: "Set password for hidden pages" });

/** A published study in the fake repo folder, with a picture of its own, as a publish would have left it. */
async function seed(slug: string, hidden: boolean) {
  if (fs.existsSync(repoFile(slug)) || fs.existsSync(privateFile(slug))) return;
  const doc = JSON.parse(fs.readFileSync(repoFile("sample-field-notes"), "utf8"));
  Object.assign(doc, { slug });
  Object.assign(doc.root.props, { title: UI_TITLES[slug], hidden, tags: [BODY_MARK], seo: { ...doc.root.props.seo, title: "", description: BODY_MARK } });
  doc.content.push({ type: "Image", props: { id: "own-picture", image: { src: `/media/${slug}/${IMAGE}`, alt: "", width: 800, height: 500 }, size: "inline" } });
  fs.mkdirSync(repoMedia(slug), { recursive: true });
  fs.writeFileSync(path.join(repoMedia(slug), IMAGE), await sharp({ create: { width: 800, height: 500, channels: 3, background: "#775533" } }).webp().toBuffer());
  fs.writeFileSync(repoFile(slug), `${JSON.stringify(doc, null, 2)}\n`);
}

/** Home has one draft, and home-edit.e2e.ts edits it too: one at a time. The wait for a turn is part of the test's time. */
function takeTurns() {
  let giveBack = () => {};
  test.beforeEach(async () => {
    test.setTimeout(180_000);
    giveBack = await homeTurn();
  });
  test.afterEach(() => giveBack());
}

async function signIn(page: Page) {
  await page.goto("/edit/sign-in");
  await page.getByLabel("Password").fill(TEST_PASSWORD);
  await page.getByRole("button", { name: "Start editing" }).click();
  await expect(page).toHaveURL("/edit", { timeout: 10_000 });
  await pastSheet(page);
}

async function publish(page: Page) {
  await drafted(page);
  await pageTools(page);
  await chip(page).getByRole("button", { name: "Publish" }).click();
}

/** What someone signed out gets at the study's link: the password page, with nothing of the study in it. */
async function asksForPassword(request: APIRequestContext, slug: string, title: string) {
  // The page that says it is hidden, and by its link the password dialog: neither has anything of the study.
  const hidden = await request.get(`/work/${slug}`);
  expect(hidden.status()).toBe(200);
  expect(await hidden.text()).toContain('href="?password=1"');
  const response = await request.get(`/work/${slug}?password=1`);
  expect(response.status()).toBe(200);
  const source = await response.text();
  expect(source).toContain('type="password"');
  for (const sent of [await hidden.text(), source]) {
    expect(sent).not.toContain(title);
    expect(sent).not.toContain(IMAGE);
  }
}

test.describe("the lock in the editor", () => {
  test.use({ viewport: { width: 1280, height: 800 } });
  takeTurns();

  test("hide, lock with a first password, Publish: out of the repo and into the private store; unlock and Publish: back", async ({ page, request }) => {
    await seed(UI, false);
    fs.rmSync(settingsFile, { force: true });
    await signIn(page);

    // Every row's menu has the lock, shown or hidden. This one is hidden first: locked and hidden, only its link reaches it.
    await expect(lockMark(page, UI)).toHaveCount(0);
    await rowPick(page, row(page, UI), "Hide from the index");
    await expect(row(page, UI)).toHaveAttribute("data-hidden", "true");

    // No password yet: the press asks for one, and setting it locks the study.
    await pressLock(page, UI);
    await expect(dialog(page)).toBeVisible();
    await dialog(page).getByLabel("New password").fill("short");
    await dialog(page).getByRole("button", { name: "Lock study" }).click();
    await expect(dialog(page).getByRole("alert")).toContainText("at least 8 characters");
    expect(fs.existsSync(settingsFile)).toBe(false);
    await dialog(page).getByLabel("New password").fill(UI_PASSWORD);
    await dialog(page).getByRole("button", { name: "Lock study" }).click();
    await expect(dialog(page)).toHaveCount(0);
    await expect(lockMark(page, UI)).toHaveCount(1);
    // Only its scrypt hash is kept, and nothing has moved before Publish.
    expect(fs.readFileSync(settingsFile, "utf8")).not.toContain(UI_PASSWORD);
    expect(JSON.parse(fs.readFileSync(settingsFile, "utf8")).hash).toMatch(/^scrypt:/);
    await drafted(page);
    expect(fs.existsSync(repoFile(UI))).toBe(true);
    expect(fs.existsSync(privateFile(UI))).toBe(false);

    await publish(page);
    await expect.poll(() => fs.existsSync(repoFile(UI)), { timeout: 20_000 }).toBe(false);
    // The file goes first and its images a moment after: wait for them too, the publish runs in another process.
    await expect.poll(() => fs.existsSync(repoMedia(UI)), { timeout: 20_000 }).toBe(false);
    expect(JSON.parse(fs.readFileSync(privateFile(UI), "utf8")).root.props).toMatchObject({ title: UI_TITLES[UI], hidden: true });
    expect(fs.existsSync(privateMedia(UI))).toBe(true);
    await asksForPassword(request, UI, UI_TITLES[UI]);
    expect((await request.get(`/media/${UI}/${IMAGE}`)).status()).toBe(401);

    // The Page menu changes the password: the menu closes, the dialog says it replaces one, and focus goes back to Page.
    await page.reload();
    await expect(lockMark(page, UI)).toHaveCount(1);
    const before = JSON.parse(fs.readFileSync(settingsFile, "utf8")).version;
    const pageButton = (await pageTools(page)).getByRole("button", { name: "Page" });
    await pageButton.click();
    await page.getByRole("menu", { name: "Page menu" }).getByRole("menuitem", { name: "Set password for hidden pages…" }).click();
    await expect(page.getByRole("menu", { name: "Page menu" })).toHaveCount(0);
    await expect(dialog(page)).toContainText("replaces the old one");
    await expect(dialog(page).getByLabel("New password")).toBeFocused();
    await dialog(page).getByRole("button", { name: "Cancel" }).click();
    await expect(dialog(page)).toHaveCount(0);
    await expect(pageButton).toBeFocused();
    expect(JSON.parse(fs.readFileSync(settingsFile, "utf8")).version).toBe(before);
    // Esc closes the dialog alone: the bar stays up, and focus is back on Page.
    await pageButton.click();
    await page.getByRole("menu", { name: "Page menu" }).getByRole("menuitem", { name: "Set password for hidden pages…" }).click();
    await expect(dialog(page).getByLabel("New password")).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(dialog(page)).toHaveCount(0);
    await expect(pageButton).toBeFocused();
    await pageButton.click();
    await page.getByRole("menu", { name: "Page menu" }).getByRole("menuitem", { name: "Set password for hidden pages…" }).click();
    await dialog(page).getByLabel("New password").fill(`${UI_PASSWORD}-2`);
    await dialog(page).getByRole("button", { name: "Save password" }).click();
    await expect(dialog(page)).toHaveCount(0);
    await expect(pageButton).toBeFocused();
    expect(JSON.parse(fs.readFileSync(settingsFile, "utf8")).version).not.toBe(before);
    // Setting a password is no edit of the page: there is nothing to publish.
    await expect(status(page)).toHaveText("Live");

    // Unlock, Publish: back in the repo with its image, still hidden, and gone from the private store.
    await pressLock(page, UI);
    await expect(lockMark(page, UI)).toHaveCount(0);
    await publish(page);
    await expect.poll(() => fs.existsSync(repoFile(UI)), { timeout: 20_000 }).toBe(true);
    expect(JSON.parse(fs.readFileSync(repoFile(UI), "utf8")).root.props).toMatchObject({ title: UI_TITLES[UI], hidden: true });
    expect(fs.existsSync(path.join(repoMedia(UI), IMAGE))).toBe(true);
    await expect.poll(() => fs.existsSync(privateFile(UI)), { timeout: 10_000 }).toBe(false);
    // The store removes the study's file first and its images next: the images are waited for, not looked for at once.
    await expect.poll(() => fs.existsSync(privateMedia(UI)), { timeout: 10_000 }).toBe(false);
  });

  test("a draft that was never published is locked straight into the private store, and no file of it is ever in the repo", async ({ page, request }) => {
    await seed(UI, true);
    await signIn(page);
    // Everything the fake repo folder is handed from here on, temp files included.
    const written: string[] = [];
    const watch = fs.watch(PUBLISH_ROOT, { recursive: true }, (_event, name) => void written.push(String(name)));

    // One that isn't ready to publish is refused in words, and its lock goes back.
    await page.getByRole("button", { name: "+ New case study" }).click();
    await page.getByLabel("Case study title").fill(`E2E lock unready ${crypto.randomUUID().slice(0, 8)}`);
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/\/edit\/work\/e2e-lock-unready-/, { timeout: 10_000 });
    const unready = new URL(page.url()).pathname.split("/").at(-1)!;
    // Not ready: an image block with no picture yet.
    await page.frameLocator("iframe").getByRole("button", { name: "Add block" }).last().click();
    await page.frameLocator("iframe").getByRole("dialog", { name: "Add block" }).getByRole("option", { name: "Image", exact: true }).click();
    await page.waitForTimeout(2_500);
    await expect(status(page)).toHaveText("Saved · draft", { timeout: 15_000 });
    await page.goto("/edit");
    await pressLock(page, unready);
    await expect(chip(page).getByRole("alert")).toContainText(`"${unready}" isn't ready to publish yet: `, { timeout: 10_000 });
    await expect(lockMark(page, unready)).toHaveCount(0);
    await page.goto(`/edit/work/${unready}`);
    await (await pageTools(page)).getByRole("button", { name: "Page" }).click();
    await page.getByRole("menu", { name: "Page menu" }).getByRole("menuitem", { name: "Delete case study…" }).click();
    await page.getByRole("button", { name: "Delete case study" }).click();
    await expect(page).toHaveURL("/edit", { timeout: 10_000 });

    // A copy of a study is a draft with nothing published, and ready: its images came with it.
    await page.goto(`/edit/work/${UI}`);
    await (await pageTools(page)).getByRole("button", { name: "Page" }).click();
    await page.getByRole("menu", { name: "Page menu" }).getByRole("menuitem", { name: "Duplicate case study" }).click();
    await expect(page).toHaveURL(/\/edit\/work\/e2e-throwaway-lock-ui-copy/, { timeout: 20_000 });
    const copy = new URL(page.url()).pathname.split("/").at(-1)!;
    const title = `Copy of ${UI_TITLES[UI]}`;
    await page.goto("/edit");
    await expect(row(page, copy)).toContainText("Draft");
    await expect(row(page, copy)).toHaveAttribute("data-hidden", "true");

    await pressLock(page, copy);
    await expect(lockMark(page, copy)).toHaveCount(1);
    await publish(page);
    await expect.poll(() => fs.existsSync(privateFile(copy)), { timeout: 20_000 }).toBe(true);
    expect(JSON.parse(fs.readFileSync(privateFile(copy), "utf8")).root.props).toMatchObject({ title, hidden: true });
    expect(fs.existsSync(privateMedia(copy))).toBe(true);
    // Published, so its draft is gone: the row no longer says Draft. The private copy is written first and the draft
    // goes last, once the commit has landed, so the page is loaded again until the publish is through.
    await expect(async () => {
      await page.reload();
      await expect(lockMark(page, copy)).toHaveCount(1, { timeout: 3_000 });
      await expect(row(page, copy)).not.toContainText(/Draft|Unpublished changes/, { timeout: 1_000 });
    }).toPass({ timeout: 20_000 });

    // The watch was listening all along: a file written now is heard, after everything before it.
    fs.writeFileSync(path.join(PUBLISH_ROOT, "watch-canary.tmp"), "");
    await expect.poll(() => written.some((name) => name.includes("watch-canary"))).toBe(true);
    fs.rmSync(path.join(PUBLISH_ROOT, "watch-canary.tmp"));
    watch.close();
    expect(written.filter((name) => name.includes(copy))).toEqual([]);
    expect(fs.existsSync(repoFile(copy))).toBe(false);
    // The file goes first and its images a moment after: wait for them too, the publish runs in another process.
    await expect.poll(() => fs.existsSync(repoMedia(copy)), { timeout: 20_000 }).toBe(false);

    // Its link asks for the password, and the password set in the editor opens it.
    await asksForPassword(request, copy, title);
    const visitor = await page.context().browser()!.newContext();
    const visit = await visitor.newPage();
    await visit.goto(`/work/${copy}?password=1`);
    await form(visit).getByLabel("Password").fill(`${UI_PASSWORD}-2`);
    await open(visit).click();
    await expect(visit.getByRole("heading", { level: 1, name: title })).toBeVisible({ timeout: 10_000 });
    await visitor.close();
  });

  test("a listed study, locked: only its card is in the repo, its link asks for the password, and the eye and the lock each work alone", async ({ page, request }) => {
    await seed(LISTED, false);
    await fsLockedStore(LOCKED_DIR).setPassword(await hashPassword(UI_PASSWORD));
    await signIn(page);
    const title = UI_TITLES[LISTED];

    // Lock it as it is, listed. Nothing asks to hide it first, and its eye stays open.
    await pressLock(page, LISTED);
    await expect(lockMark(page, LISTED)).toHaveCount(1);
    await expect(row(page, LISTED)).not.toHaveAttribute("data-hidden");
    await publish(page);
    await expect.poll(() => fs.existsSync(repoFile(LISTED)), { timeout: 20_000 }).toBe(false);
    // The file goes first and its images a moment after: wait for them too, the publish runs in another process.
    await expect.poll(() => fs.existsSync(repoMedia(LISTED)), { timeout: 20_000 }).toBe(false);
    const whole = JSON.parse(fs.readFileSync(privateFile(LISTED), "utf8"));
    expect(whole.root.props).toMatchObject({ title, hidden: false });
    expect(fs.existsSync(privateMedia(LISTED))).toBe(true);
    // The repo's side: the six fields of its card, and nothing of its body, its tags, its SEO or its images.
    const card = cardOf(LISTED);
    expect(Object.keys(card).sort()).toEqual(["client", "role", "slug", "summary", "title", "year"]);
    expect(card).toMatchObject({ slug: LISTED, title, client: whole.root.props.client, role: whole.root.props.role, year: whole.root.props.year });
    expect(typeof card.summary).toBe("string");
    expect(siteJson()).not.toContain(BODY_MARK);
    expect(siteJson()).not.toContain(IMAGE);

    // Signed out, its link is the password page; the password opens the study.
    await asksForPassword(request, LISTED, title);
    expect((await request.get(`/media/${LISTED}/${IMAGE}`)).status()).toBe(401);
    const visitor = await page.context().browser()!.newContext();
    const visit = await visitor.newPage();
    await visit.goto(`/work/${LISTED}?password=1`);
    await gateAlone(visit);
    await form(visit).getByLabel("Password").fill(UI_PASSWORD);
    await open(visit).click();
    await expect(visit.getByRole("heading", { level: 1, name: title })).toBeVisible({ timeout: 10_000 });
    await visitor.close();

    // In its editor, Unpublish asks first, and for a locked study doesn't say its text stays on GitHub: it isn't there.
    await page.goto(`/edit/work/${LISTED}`);
    await (await pageTools(page)).getByRole("button", { name: "Page" }).click();
    const unpublish = page.getByRole("menu", { name: "Page menu" }).getByRole("menuitem", { name: "Unpublish…" });
    await unpublish.click();
    // The words come from what the menu learned as it opened, so they are waited for.
    await expect(page.getByRole("alertdialog")).not.toContainText("GitHub", { timeout: 10_000 });
    await expect(page.getByRole("alertdialog")).toContainText(`Unpublish "${title}"? Its page goes offline and you keep it here.`);
    await page.getByRole("alertdialog").getByRole("button", { name: "Keep it" }).click();

    // The eye alone: hidden, it keeps its lock, its card leaves the repo and its slug leaves the order.
    await page.goto("/edit");
    await rowPick(page, row(page, LISTED), "Hide from the index");
    await expect(row(page, LISTED)).toHaveAttribute("data-hidden", "true");
    await expect(lockMark(page, LISTED)).toHaveCount(1);
    await publish(page);
    await expect.poll(() => cardOf(LISTED), { timeout: 20_000 }).toBeUndefined();
    expect(JSON.parse(siteJson()).order ?? []).not.toContain(LISTED);
    expect(siteJson()).not.toContain(title);
    expect(JSON.parse(fs.readFileSync(privateFile(LISTED), "utf8")).root.props.hidden).toBe(true);
    expect(fs.existsSync(repoFile(LISTED))).toBe(false);
    await asksForPassword(request, LISTED, title);

    // Shown again and unlocked in one Publish: back in the repo, listed, with its image, and its card gone.
    await page.reload();
    await rowPick(page, row(page, LISTED), "Show in the index");
    await pressLock(page, LISTED);
    await expect(lockMark(page, LISTED)).toHaveCount(0);
    await publish(page);
    await expect.poll(() => fs.existsSync(repoFile(LISTED)), { timeout: 20_000 }).toBe(true);
    expect(JSON.parse(fs.readFileSync(repoFile(LISTED), "utf8")).root.props).toMatchObject({ title, hidden: false });
    expect(fs.existsSync(path.join(repoMedia(LISTED), IMAGE))).toBe(true);
    expect(cardOf(LISTED)).toBeUndefined();
    await expect.poll(() => fs.existsSync(privateFile(LISTED)), { timeout: 10_000 }).toBe(false);
    // Put back, so a re-run of this file against the same folder starts where it expects to.
    await fsLockedStore(LOCKED_DIR).setPassword(await hashPassword(PASSWORD));
  });
});

test.describe("the lock on a phone", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });
  takeTurns();

  test("the sheet lies over everything that follows the index: the footer's links and the Top button", async ({ page }) => {
    await signIn(page);
    // The foot of the page, so the footer is on the screen where the sheet comes up.
    await page.locator(".site-foot-nav").scrollIntoViewIfNeeded();
    await expect(page.locator(".site-foot-nav")).toBeInViewport();
    const sheet = page.locator(".index-edit-menu[data-open][data-touch]");
    // First a near miss: the press lands beside the dots and only the click reaches them, as iOS does. On a phone that
    // is still the sheet, never the hung menu (Bernardo's iPhone, Dec 24, 2026).
    await page.locator(".index-edit-more").last().dispatchEvent("click", { detail: 1 });
    await expect(sheet).toBeVisible();
    await sheet.getByRole("button", { name: "Close menu" }).tap();
    await expect(page.locator(".index-edit-menu")).toHaveCount(0);
    await page.locator(".index-edit-more").last().tap();
    await expect(sheet).toBeVisible();
    // Closed again, the dots are at rest: a phone keeps "hover" on the last thing tapped, and that must not leave the
    // dots filled as if the menu were still up (Bernardo's iPhone, Dec 24, 2026).
    await sheet.getByRole("button", { name: "Close menu" }).tap();
    await expect(page.locator(".index-edit-menu")).toHaveCount(0);
    // The hover is put there by hand: this browser lets go of it on its own, an iPhone does not.
    await page.locator(".index-edit-more").last().hover();
    expect(await page.locator(".index-edit-more").last().evaluate((el) => [el.matches(":hover"), getComputedStyle(el).backgroundColor])).toEqual([true, "rgba(0, 0, 0, 0)"]);
    await page.locator(".index-edit-more").last().tap();
    await expect(sheet).toBeVisible();
    await expect.poll(async () => Math.round((await sheet.boundingBox())!.y + (await sheet.boundingBox())!.height)).toBe(page.viewportSize()!.height);
    // Every part of the sheet, sampled on a grid: nothing of the page shows through or takes the tap.
    const over = await sheet.evaluate((el) => {
      const box = el.getBoundingClientRect();
      const found = new Set<string>();
      for (let y = box.top + 6; y < box.bottom - 4; y += 12)
        for (let x = 6; x < box.right - 4; x += 12) {
          const top = document.elementFromPoint(x, y);
          if (top && !el.contains(top) && !top.closest(".editor-surface, [class*='editor-']")) found.add((top.closest("a, button") ?? top).outerHTML.slice(0, 80));
        }
      return [...found];
    });
    expect(over).toEqual([]);
    await sheet.getByRole("button", { name: "Close menu" }).tap();
    await expect(page.locator(".index-edit-menu[data-open]")).toHaveCount(0);
  });

  test("the dots bring the menu up from the bottom edge, a tap locks, and Publish moves the study", async ({ page }) => {
    await seed(TOUCH, true);
    await signIn(page);
    const dots = row(page, TOUCH).locator(".index-edit-more");
    await dots.scrollIntoViewIfNeeded();
    await dots.tap();
    const sheet = page.locator(".index-edit-menu[data-open][data-touch]");
    await expect(sheet).toBeVisible();
    // A sheet: as wide as the screen and ending on its bottom edge, every line in reach.
    await expect.poll(async () => Math.round((await sheet.boundingBox())!.y + (await sheet.boundingBox())!.height)).toBe(page.viewportSize()!.height);
    expect((await sheet.boundingBox())!.width).toBe(page.viewportSize()!.width);
    // The page behind holds still under a finger on the sheet, and a pull down closes it (Bernardo, Dec 24, 2026).
    const cdp = await page.context().newCDPSession(page);
    const box = (await sheet.boundingBox())!;
    const x = Math.round(box.x + box.width / 2);
    const finger = (type: "touchStart" | "touchMove" | "touchEnd", y?: number) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: y === undefined ? [] : [{ x, y: Math.round(y) }] });
    const scrolled = await page.evaluate(() => scrollY);
    // Up first: a drag that would scroll the page if the sheet let it through.
    await finger("touchStart", box.y + 60);
    for (let step = 1; step <= 6; step++) await finger("touchMove", box.y + 60 - step * 20);
    await finger("touchEnd");
    expect(await page.evaluate(() => scrollY)).toBe(scrolled);
    await expect(sheet).toBeVisible();
    // Down, past a quarter of its height: it follows the finger and closes.
    await finger("touchStart", box.y + 20);
    for (let step = 1; step <= 8; step++) await finger("touchMove", box.y + 20 + step * 20);
    expect(await sheet.evaluate((el) => (el as HTMLElement).style.transform)).toMatch(/translateY\(1\d\dpx\)/);
    await finger("touchEnd");
    await expect(page.locator(".index-edit-menu[data-open]")).toHaveCount(0);
    expect(await page.evaluate(() => scrollY)).toBe(scrolled);
    await expect(lockMark(page, TOUCH)).toHaveCount(0);
    await dots.tap();
    await expect(sheet).toBeVisible();
    // The handle puts it away, and nothing was asked for.
    await sheet.getByRole("button", { name: "Close menu" }).tap();
    await expect(page.locator(".index-edit-menu[data-open]")).toHaveCount(0);
    await expect(lockMark(page, TOUCH)).toHaveCount(0);

    await dots.tap();
    await sheet.getByRole("menuitem", { name: "Lock behind the password" }).tap();
    await expect(lockMark(page, TOUCH)).toHaveCount(1);
    expect(fs.existsSync(repoFile(TOUCH))).toBe(true);

    // A study behind the password is sent by its link: the sheet now has Copy link, which says it copied and goes away.
    await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
    await dots.tap();
    await sheet.getByRole("menuitem", { name: "Copy link" }).tap();
    await expect(sheet.getByRole("menuitem", { name: "Link copied" })).toBeVisible();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(new URL(`/work/${TOUCH}`, page.url()).href);
    await expect(page.locator(".index-edit-menu[data-open]")).toHaveCount(0);

    await drafted(page);
    await chip(page).locator(".editor-chip > button").tap();
    await chip(page).getByRole("button", { name: "Publish" }).tap();
    await expect.poll(() => fs.existsSync(repoFile(TOUCH)), { timeout: 20_000 }).toBe(false);
    // The file goes first and its images a moment after: wait for them too, the publish runs in another process.
    await expect.poll(() => fs.existsSync(repoMedia(TOUCH)), { timeout: 20_000 }).toBe(false);
    expect(fs.existsSync(privateFile(TOUCH))).toBe(true);
    expect(fs.existsSync(privateMedia(TOUCH))).toBe(true);
    // Put back, so a re-run of this file against the same folder starts where it expects to.
    await fsLockedStore(LOCKED_DIR).setPassword(await hashPassword(PASSWORD));
  });
});
