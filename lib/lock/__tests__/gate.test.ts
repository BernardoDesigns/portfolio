import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import type { ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { getPublicCaseStudy } from "../../content/repo";

const jar = vi.hoisted(() => {
  const values = new Map<string, string>();
  return {
    values,
    get: (name: string) => (values.has(name) ? { name, value: values.get(name)! } : undefined),
    set: vi.fn((name: string, value: string) => void values.set(name, value)),
    delete: vi.fn((options: { name: string }) => void values.delete(options.name)),
  };
});
const sleep = vi.hoisted(() => vi.fn<(ms: number) => Promise<void>>(async () => {}));
vi.mock("next/cache", () => ({ io: async () => {}, cacheLife: () => {} }));
vi.mock("next/headers", () => ({ cookies: async () => jar, draftMode: async () => ({ isEnabled: false }) }));
vi.mock("next/navigation", () => ({
  redirect: (to: string) => {
    throw new Error(`redirect:${to}`);
  },
  notFound: () => {
    throw new Error("404");
  },
}));
vi.mock("node:timers/promises", () => ({ setTimeout: sleep }));

const { openLocked } = await import("../actions");
const { mayOpenLocked } = await import("../visitor");
const { PasswordPage, WRONG_PASSWORD } = await import("@/components/case/PasswordPage");
const { LOCKED_MARK, markedSlug } = await import("../mark");
const tokens = await import("../../auth/tokens");
const { hashPassword } = await import("../../auth/password");
const { getLockedStore } = await import("../../stores");
const { GET } = await import("@/app/api/edit/media/[slug]/[name]/route");
const { default: WorkPage, generateMetadata } = await import("@/app/(site)/work/[slug]/page");
const { SESSION_COOKIE, VISITOR_COOKIE, VISITOR_SECONDS, VISITOR_THROTTLE_COOKIE } = tokens;

const SLUG = "test-secret";
const OTHER = "test-secret-two";
const TITLE = "Nobody may read this title";
const PASSWORD = "throwaway words";
const IMAGE = `${"c".repeat(24)}.webp`;
const bytes = Buffer.from("the image");

const study = (slug: string) => {
  const doc = structuredClone({ ...getPublicCaseStudy("sample-field-notes")!, slug });
  doc.root.props.title = TITLE;
  doc.root.props.seo = { ...doc.root.props.seo, title: "" };
  doc.root.props.hidden = true;
  return doc;
};
const form = (password?: string, slug: string = SLUG) => {
  const data = new FormData();
  data.set("slug", slug);
  if (password !== undefined) data.set("password", password);
  return data;
};
const media = (slug = SLUG, name = IMAGE) => GET(new Request(`http://localhost/media/${slug}/${name}`), { params: Promise.resolve({ slug, name }) });
const visitor = async () => jar.values.set(VISITOR_COOKIE, tokens.issueVisitor((await getLockedStore().settings())!.version)!);
/** The page for a locked address, as the proxy sends it, rendered as the server would. */
async function page(slug = SLUG, search: Record<string, string> = {}) {
  const { type, props } = (await WorkPage({ params: Promise.resolve({ slug: `${LOCKED_MARK}${slug}` }), searchParams: Promise.resolve(search) })) as ReactElement<object>;
  return renderToStaticMarkup(await (type as (props: object) => Promise<ReactElement>)(props));
}
let read: { mock: { calls: unknown[][] }; mockClear: () => void };

beforeEach(async () => {
  jar.values.clear();
  vi.clearAllMocks();
  vi.unstubAllEnvs();
  vi.stubEnv("EDIT_SESSION_SECRET", "s".repeat(40));
  vi.stubEnv("STORE", "fs");
  const tmp = await fs.mkdtemp(path.join(os.tmpdir(), "lock-gate-"));
  vi.stubEnv("STORE_FS_LOCKED_DIR", path.join(tmp, "locked"));
  vi.stubEnv("STORE_FS_DRAFTS_DIR", path.join(tmp, "drafts"));
  vi.stubEnv("STORE_FS_MEDIA_DIR", path.join(tmp, "media"));
  const locked = getLockedStore();
  await locked.setPassword(await hashPassword(PASSWORD));
  for (const slug of [SLUG, OTHER]) await locked.commit({ slug, doc: study(slug), expect: null, media: [IMAGE], readMedia: async () => bytes });
  read = vi.spyOn(fs, "readFile");
  read.mockClear();
});

/** What the test read of the study itself (its JSON or an image), as opposed to the settings file. */
const studyReads = () => read.mock.calls.map(([file]) => String(file)).filter((file) => file.includes(SLUG));

describe("the marked address", () => {
  it("is a param no slug can be", () => {
    expect(markedSlug(`${LOCKED_MARK}${SLUG}`)).toBe(SLUG);
    expect(markedSlug(SLUG)).toBeUndefined();
    expect(markedSlug(LOCKED_MARK)).toBe("");
  });
});

describe("mayOpenLocked", () => {
  it("is no for a browser with nothing, and asks the store nothing", async () => {
    const locked = getLockedStore();
    const settings = vi.spyOn(locked, "settings");
    expect(await mayOpenLocked(locked)).toBe(false);
    expect(settings).not.toHaveBeenCalled();
  });

  it("is yes for a visitor cookie of the password as it is now, until the password changes", async () => {
    await visitor();
    expect(await mayOpenLocked()).toBe(true);
    await getLockedStore().setPassword(await hashPassword("another throwaway"));
    expect(await mayOpenLocked()).toBe(false);
  });

  it("is yes for a live editor session, and no for one that has run out", async () => {
    jar.values.set(SESSION_COOKIE, tokens.issueSession()!);
    expect(await mayOpenLocked()).toBe(true);
    jar.values.set(SESSION_COOKIE, tokens.issueSession(Date.now() - 13 * 60 * 60 * 1000)!);
    expect(await mayOpenLocked()).toBe(false);
  });

  it("never takes one cookie for the other, or a throttle cookie for either", async () => {
    const version = (await getLockedStore().settings())!.version;
    const asVisitor = tokens.issueVisitor(version)!;
    jar.values.set(SESSION_COOKIE, asVisitor);
    expect(await mayOpenLocked()).toBe(false);
    expect(tokens.sessionExpiry(asVisitor)).toBeFalsy();
    jar.values.clear();
    jar.values.set(VISITOR_COOKIE, tokens.issueSession()!);
    expect(await mayOpenLocked()).toBe(false);
    jar.values.set(VISITOR_COOKIE, tokens.issueThrottle(1, process.env, "visitor-throttle")!);
    expect(await mayOpenLocked()).toBe(false);
  });

  it("is no for a cookie signed with another secret, one that ran out, and when the store doesn't answer", async () => {
    const version = (await getLockedStore().settings())!.version;
    jar.values.set(VISITOR_COOKIE, tokens.issueVisitor(version, Date.now(), { EDIT_SESSION_SECRET: "x".repeat(40) })!);
    expect(await mayOpenLocked()).toBe(false);
    jar.values.set(VISITOR_COOKIE, tokens.issueVisitor(version, Date.now() - (VISITOR_SECONDS + 1) * 1000)!);
    expect(await mayOpenLocked()).toBe(false);
    await visitor();
    expect(await mayOpenLocked({ ...getLockedStore(), settings: () => Promise.reject(new Error("store down")) })).toBe(false);
  });
});

describe("openLocked", () => {
  it("sets a 12h httpOnly, SameSite=Lax cookie for the whole site on the right password, and goes back to the study", async () => {
    jar.values.set(VISITOR_THROTTLE_COOKIE, tokens.issueThrottle(2, process.env, "visitor-throttle")!);
    await expect(openLocked(form(PASSWORD))).rejects.toThrow(`redirect:/work/${SLUG}`);
    expect(jar.set).toHaveBeenCalledWith(VISITOR_COOKIE, expect.any(String), { httpOnly: true, secure: false, sameSite: "lax", path: "/", maxAge: 12 * 60 * 60 });
    expect(jar.delete).toHaveBeenCalledWith(expect.objectContaining({ name: VISITOR_THROTTLE_COOKIE, path: "/" }));
    // One cookie, not one per study: it opens every locked study, and it is no editor session.
    expect(await mayOpenLocked()).toBe(true);
    expect(tokens.sessionExpiry(jar.values.get(VISITOR_COOKIE))).toBeFalsy();
    expect(jar.values.has(SESSION_COOKIE)).toBe(false);
  });

  it("refuses a wrong, empty or missing password the same way, counting each try in its own cookie", async () => {
    for (const [tries, password] of [[1, "not the password"], [2, ""], [3, undefined]] as const) {
      await expect(openLocked(form(password))).rejects.toThrow(`redirect:/work/${SLUG}?wrong=1`);
      expect(tokens.readThrottle(jar.values.get(VISITOR_THROTTLE_COOKIE), process.env, "visitor-throttle")).toBe(tries);
    }
    expect(jar.values.has(VISITOR_COOKIE)).toBe(false);
    expect(jar.set).toHaveBeenLastCalledWith(VISITOR_THROTTLE_COOKIE, expect.any(String), expect.objectContaining({ httpOnly: true, sameSite: "lax", path: "/" }));
    // Its own cookie and purpose: wrong tries here never slow the editor's sign-in.
    expect(jar.values.has(tokens.THROTTLE_COOKIE)).toBe(false);
    expect(tokens.readThrottle(jar.values.get(VISITOR_THROTTLE_COOKIE))).toBe(0);
  });

  it("waits longer after each wrong try, and the editor's own count doesn't slow a visitor", async () => {
    jar.values.set(tokens.THROTTLE_COOKIE, tokens.issueThrottle(8)!);
    await expect(openLocked(form("wrong one"))).rejects.toThrow("?wrong=1");
    expect(sleep).toHaveBeenLastCalledWith(tokens.delayFor(0));
    await expect(openLocked(form("wrong two"))).rejects.toThrow("?wrong=1");
    expect(sleep).toHaveBeenLastCalledWith(tokens.delayFor(1));
    jar.values.set(VISITOR_THROTTLE_COOKIE, tokens.issueThrottle(6, process.env, "visitor-throttle")!);
    await expect(openLocked(form(PASSWORD))).rejects.toThrow(`redirect:/work/${SLUG}`);
    expect(sleep).toHaveBeenLastCalledWith(tokens.delayFor(6));
    expect(tokens.delayFor(6)).toBeGreaterThan(tokens.delayFor(1));
  });

  it("goes back to the photography page, or a later page of its roll, when the form names one by a checked number", async () => {
    const photos = (password: string, page: string) => {
      const data = form(password, "");
      data.delete("slug");
      data.set("photos", page);
      return data;
    };
    await expect(openLocked(photos(PASSWORD, "1"))).rejects.toThrow(/^redirect:\/photography$/);
    await expect(openLocked(photos(PASSWORD, "3"))).rejects.toThrow(/^redirect:\/photography\/3$/);
    await expect(openLocked(photos("not the password", "1"))).rejects.toThrow(/^redirect:\/photography\?wrong=1$/);
    for (const page of ["0", "2/../../edit", "//evil.example", "12345"]) await expect(openLocked(photos(PASSWORD, page))).rejects.toThrow(/^redirect:\/$/);
  });

  it("only ever goes back to a study's own address", async () => {
    for (const slug of ["//evil.example", "../edit", "https://evil.example", ""]) {
      await expect(openLocked(form("not the password", slug))).rejects.toThrow(/^redirect:\/$/);
      await expect(openLocked(form(PASSWORD, slug))).rejects.toThrow(/^redirect:\/$/);
    }
  });

  it("lets nobody in while no password is set, or when the store doesn't answer", async () => {
    await fs.rm(path.join(process.env.STORE_FS_LOCKED_DIR!, "_settings.json"));
    await expect(openLocked(form(PASSWORD))).rejects.toThrow("?wrong=1");
    await expect(openLocked(form(""))).rejects.toThrow("?wrong=1");
    expect(jar.values.has(VISITOR_COOKIE)).toBe(false);
    vi.stubEnv("STORE", "nonsense");
    await expect(openLocked(form(PASSWORD))).rejects.toThrow();
    expect(jar.values.has(VISITOR_COOKIE)).toBe(false);
  });

  it("stops letting the old password in once it changes", async () => {
    await getLockedStore().setPassword(await hashPassword("another throwaway"));
    await expect(openLocked(form(PASSWORD))).rejects.toThrow("?wrong=1");
    await expect(openLocked(form("another throwaway"))).rejects.toThrow(`redirect:/work/${SLUG}`);
  });
});

describe("the password page", () => {
  it("is given the slug from the address and nothing else, and says nothing of the study", async () => {
    const html = renderToStaticMarkup(PasswordPage({ slug: SLUG, wrong: false, action: openLocked }));
    expect(html).toContain('type="password"');
    expect(html).toContain(`name="slug" value="${SLUG}"`);
    expect(html).not.toContain(WRONG_PASSWORD);
    expect(renderToStaticMarkup(PasswordPage({ slug: SLUG, wrong: true, action: openLocked }))).toMatch(/<p[^>]*role="alert"[^>]*>.*That password didn/);
  });

  it("is all a browser without the password gets, and the study is never read for it", async () => {
    // First the page that says it is hidden, with the way to the password dialog at the same address.
    const hidden = await page();
    expect(hidden).toContain("Page hidden");
    expect(hidden).toContain('href="?password=1"');
    expect(hidden).not.toContain('type="password"');
    const html = await page(SLUG, { password: "" });
    expect(html).toContain('type="password"');
    for (const sent of [hidden, html]) {
      expect(sent).not.toContain(TITLE);
      expect(sent).not.toContain(IMAGE);
    }
    expect(studyReads()).toEqual([]);
    expect(await page(SLUG, { wrong: "" })).toContain('role="alert"');
    expect(studyReads()).toEqual([]);
  });

  it("has a title that names nothing, and is never indexed, without reading the study", async () => {
    expect(await generateMetadata({ params: Promise.resolve({ slug: `${LOCKED_MARK}${SLUG}` }), searchParams: Promise.resolve({}) })).toEqual({ title: "Private case study", robots: { index: false, follow: false } });
    expect(studyReads()).toEqual([]);
  });

  it("gives way to the study for a visitor with the cookie, for every locked study, still not indexed", async () => {
    await visitor();
    for (const slug of [SLUG, OTHER]) {
      const html = await page(slug);
      expect(html).toContain(TITLE);
      expect(html).not.toContain('type="password"');
    }
    expect(await generateMetadata({ params: Promise.resolve({ slug: `${LOCKED_MARK}${SLUG}` }), searchParams: Promise.resolve({}) })).toEqual({ title: TITLE, robots: { index: false, follow: false } });
  });

  it("shows the editor the study too, and asks again once the password changes", async () => {
    jar.values.set(SESSION_COOKIE, tokens.issueSession()!);
    expect(await page()).toContain(TITLE);
    jar.values.clear();
    await visitor();
    await getLockedStore().setPassword(await hashPassword("another throwaway"));
    expect(await page()).not.toContain(TITLE);
  });

  it("is a 404 for a marked address that is no slug, one that isn't locked, and an unpublished study", async () => {
    await expect(page("Not A Slug")).rejects.toThrow("404");
    await visitor();
    await expect(page("test-not-locked")).rejects.toThrow("404");
    const doc = study(SLUG);
    doc.root.props.offSite = true;
    await getLockedStore().commit({ slug: SLUG, doc, expect: "any", media: [], readMedia: async () => null });
    await expect(page()).rejects.toThrow("404");
  });
});

describe("a locked study's images", () => {
  it("are refused without the cookie, before anything is read, and never cached", async () => {
    const response = await media();
    expect(response.status).toBe(401);
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(studyReads()).toEqual([]);
  });

  it("are served to a visitor with the cookie, private and never stored", async () => {
    await visitor();
    const response = await media();
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("image/webp");
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(Buffer.from(await response.arrayBuffer())).toEqual(bytes);
    expect((await media(OTHER)).status).toBe(200);
  });

  it("are refused again once the password changes", async () => {
    await visitor();
    await getLockedStore().setPassword(await hashPassword("another throwaway"));
    expect((await media()).status).toBe(401);
  });

  it("are all a visitor gets: a draft's upload, an unknown name and a bad one are 404s", async () => {
    const { getDraftStores } = await import("../../stores");
    await getDraftStores().media.put("test-draft-only", IMAGE, bytes);
    await visitor();
    for (const [slug, name] of [["test-draft-only", IMAGE], [SLUG, `${"d".repeat(24)}.webp`], [SLUG, "_settings.json"], ["..", IMAGE]]) {
      const response = await media(slug, name);
      expect(response.status).toBe(404);
      expect(response.headers.get("cache-control")).toBe("private, no-store");
    }
  });

  it("are served to the editor too, with a draft's uploads, kept by that browser alone", async () => {
    const { getDraftStores } = await import("../../stores");
    await getDraftStores().media.put("test-draft-only", IMAGE, Buffer.from("an upload"));
    jar.values.set(SESSION_COOKIE, tokens.issueSession()!);
    const locked = await media();
    expect(Buffer.from(await locked.arrayBuffer())).toEqual(bytes);
    expect(locked.headers.get("cache-control")).toBe("private, max-age=31536000, immutable");
    expect(Buffer.from(await (await media("test-draft-only")).arrayBuffer())).toEqual(Buffer.from("an upload"));
  });
});

describe("siteClosedNow", () => {
  // The Blob store reads the clock. Asked before the page has asked for the request, Next takes the page for one
  // being built ahead and fails it: /photography answered 500 in production on Dec 28, 2026. The file store never
  // reads the clock, so only the order in the source can be held here.
  it("asks for the request, then the clock, before it asks the store", async () => {
    const { readFileSync } = await import("node:fs");
    const src = readFileSync("lib/lock/visitor.ts", "utf8");
    expect(src).toMatch(/export async function siteClosedNow\(\): Promise<boolean> \{[^}]*await cookies\(\);\s*await io\(\);\s*return getLockedStore\(\)\s*\.siteClosed\(\)/);
  });
});
