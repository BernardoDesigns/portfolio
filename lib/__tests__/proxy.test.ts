import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { NextRequest } from "next/server";
import { getRewrittenUrl, isRewrite, unstable_doesMiddlewareMatch } from "next/experimental/testing/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { VISITOR_COOKIE, issueSession, issueThrottle, issueVisitor } from "../auth/tokens";
import type { CaseStudy } from "../content/schema";
import type { LockedStore } from "../stores";

/**
 * The build's studies, with those the tests own: in the public lists (one per test that asks about one, since a "not
 * locked" is believed for half a minute), one hidden, as an older build would still have them, and what the build's
 * site.json lists as locked: a card alone, and a card beside a file, which only a repo edited by hand could hold.
 */
const BUILT = { listed: "proxy-test-listed", hidden: "proxy-test-hidden", carded: "proxy-test-carded", both: "proxy-test-both" };
const OPEN = ["a", "b", "c", "d", "e", "f"].map((n) => `proxy-test-open-${n}`);
vi.mock("../content/repo", async (original) => {
  const repo = await original<typeof import("../content/repo")>();
  const as = (slug: string, hidden: boolean): CaseStudy => {
    const study = structuredClone(repo.getCaseStudy("sample-field-notes")!);
    return { ...study, slug, root: { props: { ...study.root.props, hidden } } };
  };
  const open = ["a", "b", "c", "d", "e", "f"].map((n) => as(`proxy-test-open-${n}`, false));
  return {
    ...repo,
    loadAllCaseStudies: () => [...repo.loadAllCaseStudies(), as("proxy-test-listed", false), as("proxy-test-hidden", true), as("proxy-test-both", false), ...open],
    lockedCardSlugs: () => ["proxy-test-carded", "proxy-test-both"],
  };
});
/** The private store the proxy asks: a temp folder, or `stand.in` when a test needs one that fails or hangs. */
const stand = vi.hoisted(() => ({ in: undefined as LockedStore | undefined }));
vi.mock("../stores", async (original) => {
  const stores = await original<typeof import("../stores")>();
  return { ...stores, getLockedStore: () => stand.in ?? stores.getLockedStore() };
});
const { loadAllCaseStudies } = await import("../content/repo");
const { fsLockedStore } = await import("../stores/fs");
const { config, proxy } = await import("../../proxy");

const run = async (path: string, cookie?: string) =>
  proxy(new NextRequest(`http://localhost:3000${path}`, cookie ? { headers: { cookie } } : {}));

let lockedDir: string;
beforeEach(() => {
  vi.unstubAllEnvs();
  vi.useRealTimers();
  stand.in = undefined;
  lockedDir = fs.mkdtempSync(path.join(os.tmpdir(), "proxy-locked-"));
  vi.stubEnv("STORE", "fs");
  vi.stubEnv("STORE_FS_LOCKED_DIR", lockedDir);
});

/** Locks a slug the way the store keeps it: its doc in the private folder. */
async function lock(slug: string) {
  const doc = { ...loadAllCaseStudies().find((study) => study.slug === BUILT.hidden)!, slug };
  await fsLockedStore(lockedDir).commit({ slug, doc, expect: null, media: [], readMedia: async () => null });
}

describe("proxy", () => {
  it.each([
    ["/work/x", true],
    // Every page: the whole site can be locked (proxy: the whole site, below).
    ["/work", true],
    ["/work/x/y", true],
    ["/", true],
    ["/photography", true],
    ["/photography/2", true],
    ["/under-construction", true],
    // Never a file: the Under construction page needs its styles, fonts, icons and the fingerprint.
    ["/_next/static/chunks/a.css", false],
    ["/fingerprint-mark.webp", false],
    ["/favicon.ico", false],
    ["/media/some-slug/cover.jpg", false],
    // The sitemap lists the site's pages, so the whole site's lock stands in front of it. No other .xml is a page's,
    // and robots.txt names no page: it is left alone, like every .txt.
    ["/sitemap.xml", true],
    ["/sitemap.xml?x=1", true],
    ["/work/sitemap.xml", false],
    ["/feed.xml", false],
    ["/robots.txt", false],
    // The photography page's photos are served to everyone, so the whole site's lock has to stand in front of them.
    ["/media/photography/0123456789abcdef01234567.webp", true],
    ["/media/photography/0123456789abcdef01234567-640.avif", true],
    ["/media/photography-notes/0123456789abcdef01234567.webp", false],
    // A page's own data, which holds all its words, is the page and never a file.
    ["/work.rsc", true],
    ["/work/x.rsc", true],
    ["/index.segments/_full.segment.rsc", true],
    ["/work/x.segments/_full.segment.rsc", true],
    ["/edit.segments/_full.segment.rsc", true],
    ["/work/x.anything", true],
    ["/edit", true],
    ["/edit/sign-in", true],
    ["/edit/some-slug", true],
    ["/api/edit", true],
    ["/api/edit/session", true],
    ["/api/editor/x", true],
    ["/api/other", false],
    ["/editorial", true],
  ])("matcher on %s: %s", (url, matches) => {
    expect(unstable_doesMiddlewareMatch({ config, url })).toBe(matches);
  });

  it("lets a public slug through", async () => {
    expect(isRewrite(await run("/work/sample-field-notes"))).toBe(false);
  });

  it("lets a hidden study's link through", async () => {
    const response = await run(`/work/${BUILT.hidden}`);
    expect(response.headers.get("x-middleware-next")).toBe("1");
  });

  it("rewrites an unknown slug to a path no route matches, so Next answers 404", async () => {
    const response = await run("/work/no-such-case-study");
    expect(isRewrite(response)).toBe(true);
    expect(getRewrittenUrl(response)).toBe("http://localhost:3000/404");
    expect(response.status).toBe(404);
  });

  it("treats an escaped slug as unknown, since public slugs are plain words", async () => {
    expect(getRewrittenUrl(await run("/work/%E0%A4%A"))).toBe("http://localhost:3000/404");
  });
});

describe("proxy: locked studies", () => {
  /** A store whose every question fails, or never answers. */
  const failing = (has: LockedStore["has"]) => ({ has }) as LockedStore;
  const quiet = () => vi.spyOn(console, "error").mockImplementation(() => {});

  it("sends a locked slug to the page under its marked name, private and unindexed, with its query", async () => {
    await lock("locked-only-here");
    const response = await run("/work/locked-only-here?wrong=1");
    expect(getRewrittenUrl(response)).toBe("http://localhost:3000/work/~locked-only-here?wrong=1");
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(response.headers.get("x-robots-tag")).toBe("noindex, nofollow");
  });

  it("does the same with a visitor's cookie or a session: the page is what checks them", async () => {
    vi.stubEnv("EDIT_SESSION_SECRET", "p".repeat(32));
    await lock("locked-only-here");
    for (const cookie of [`study_visitor=${issueVisitor("v1")}`, `edit_session=${issueSession()}`]) {
      expect(getRewrittenUrl(await run("/work/locked-only-here", cookie))).toBe("http://localhost:3000/work/~locked-only-here");
    }
  });

  it("lets the lock win while an older build still has the study's own page", async () => {
    await lock(BUILT.hidden);
    expect(getRewrittenUrl(await run(`/work/${BUILT.hidden}`))).toBe(`http://localhost:3000/work/~${BUILT.hidden}`);
  });

  it("closes the page's own data with it, which an older build still answers with every word of the study", async () => {
    await lock(BUILT.hidden);
    for (const data of [".rsc", ".segments/_full.segment.rsc", ".segments/_tree.segment.rsc"]) {
      expect(getRewrittenUrl(await run(`/work/${BUILT.hidden}${data}`)), data).toBe(`http://localhost:3000/work/~${BUILT.hidden}`);
    }
  });

  it("asks the private store about a study in the build's public lists too, so one locked a minute ago is closed at once", async () => {
    const [slug] = OPEN;
    expect((await run(`/work/${slug}`)).headers.get("x-middleware-next")).toBe("1");
    // Locked since: the build still has its public page, and the next request already gets the password page.
    vi.useFakeTimers({ now: Date.now() + 31_000, toFake: ["Date"] });
    await lock(slug);
    const response = await run(`/work/${slug}`);
    expect(getRewrittenUrl(response)).toBe(`http://localhost:3000/work/~${slug}`);
    expect(response.headers.get("cache-control")).toBe("private, no-store");
  });

  it("believes a 'not locked' for a public study for half a minute, and a 'locked' never: that is asked every time", async () => {
    const slug = OPEN[1];
    const store = fsLockedStore(lockedDir);
    const has = vi.fn<LockedStore["has"]>((asked) => store.has(asked));
    stand.in = { ...store, has };
    vi.useFakeTimers({ now: Date.now(), toFake: ["Date"] });
    for (let n = 0; n < 3; n++) expect((await run(`/work/${slug}`)).headers.get("x-middleware-next")).toBe("1");
    expect(has).toHaveBeenCalledTimes(1);
    vi.setSystemTime(Date.now() + 30_001);
    await lock(slug);
    for (let n = 0; n < 3; n++) expect(isRewrite(await run(`/work/${slug}`))).toBe(true);
    expect(has).toHaveBeenCalledTimes(4);
    // A hidden study is never remembered either way.
    has.mockClear();
    await run(`/work/${BUILT.hidden}`);
    await run(`/work/${BUILT.hidden}`);
    expect(has).toHaveBeenCalledTimes(2);
  });

  it("serves a public study as built when the store fails or is slow: an ordinary page never goes down with it", async () => {
    quiet();
    stand.in = failing(async () => {
      throw new Error("store down");
    });
    expect((await run(`/work/${OPEN[2]}`)).headers.get("x-middleware-next")).toBe("1");
    // And asks again the next time: a failure is not remembered as "not locked".
    const store = fsLockedStore(lockedDir);
    await lock(OPEN[2]);
    stand.in = store;
    expect(isRewrite(await run(`/work/${OPEN[2]}`))).toBe(true);

    vi.useFakeTimers();
    stand.in = failing(() => new Promise(() => {}));
    const answer = run(`/work/${OPEN[3]}`);
    await vi.advanceTimersByTimeAsync(1200);
    expect((await answer).headers.get("x-middleware-next")).toBe("1");
  });

  it("sends a locked study the index lists to the password page, like a hidden one", async () => {
    await lock(BUILT.carded);
    const response = await run(`/work/${BUILT.carded}`);
    expect(getRewrittenUrl(response)).toBe(`http://localhost:3000/work/~${BUILT.carded}`);
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(response.headers.get("x-robots-tag")).toBe("noindex, nofollow");
  });

  it("never lets a slug the index lists as locked skip the store, whatever file sits beside its card", async () => {
    quiet();
    // Locked: the password page, though the build has a public file for it.
    await lock(BUILT.both);
    expect(getRewrittenUrl(await run(`/work/${BUILT.both}`))).toBe(`http://localhost:3000/work/~${BUILT.both}`);
    // No answer: nothing is shown, for the one with a file and the one without.
    stand.in = failing(async () => {
      throw new Error("store down");
    });
    for (const slug of [BUILT.both, BUILT.carded]) {
      const response = await run(`/work/${slug}`);
      expect(response.status).toBe(503);
      expect(response.headers.get("x-middleware-next")).toBeNull();
      expect(isRewrite(response)).toBe(false);
    }
    vi.useFakeTimers();
    stand.in = failing(() => new Promise(() => {}));
    const answer = run(`/work/${BUILT.carded}`);
    await vi.advanceTimersByTimeAsync(1200);
    // Not the short wait of a public page: this one is not public.
    await vi.advanceTimersByTimeAsync(1800);
    expect((await answer).status).toBe(503);
  });

  it("says to come back in a minute, not 404, while the build that lists a study as locked has no page for the unlocked one", async () => {
    // Unlocked (or deleted) since this build: the store has no copy, the build has only its card.
    const response = await run(`/work/${BUILT.carded}`);
    expect(response.status).toBe(503);
    expect(response.headers.get("retry-after")).toBe("30");
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(await response.text()).toBe("This case study is being updated. Try again in a minute.");
    // With a file in the build beside the card, that file is what the repo publishes: it opens.
    expect((await run(`/work/${BUILT.both}`)).headers.get("x-middleware-next")).toBe("1");
  });

  it("still gives an unknown slug a real 404 when nothing is locked, and the marked name can't be asked for", async () => {
    await lock("locked-only-here");
    expect((await run("/work/not-locked-not-built")).status).toBe(404);
    expect((await run("/work/~locked-only-here")).status).toBe(404);
    expect((await run("/work/%7Elocked-only-here")).status).toBe(404);
  });

  it("fails closed when the private store can't be reached: no hidden or unknown study, and public ones as ever", async () => {
    quiet();
    stand.in = failing(async () => {
      throw new Error("store down");
    });
    for (const slug of [BUILT.hidden, "may-be-locked"]) {
      const response = await run(`/work/${slug}`);
      expect(response.status).toBe(503);
      expect(response.headers.get("cache-control")).toBe("private, no-store");
      expect(isRewrite(response)).toBe(false);
      expect(response.headers.get("x-middleware-next")).toBeNull();
    }
    expect((await run(`/work/${BUILT.listed}`)).headers.get("x-middleware-next")).toBe("1");
    expect((await run(`/work/${OPEN[4]}`)).headers.get("x-middleware-next")).toBe("1");
  });

  it("fails closed the same way when the store has no credentials", async () => {
    quiet();
    vi.stubEnv("STORE", "remote");
    vi.stubEnv("BLOB_STORE_ID", "");
    vi.stubEnv("BLOB_READ_WRITE_TOKEN", "");
    expect((await run(`/work/${BUILT.hidden}`)).status).toBe(503);
  });

  it("gives up on a store that doesn't answer, after 3 seconds, and shows nothing", async () => {
    quiet();
    vi.useFakeTimers();
    stand.in = failing(() => new Promise(() => {}));
    const answer = run(`/work/${BUILT.hidden}`);
    await vi.advanceTimersByTimeAsync(3000);
    expect((await answer).status).toBe(503);
  });

  it("keeps an editor's draft preview of a study that isn't locked", async () => {
    vi.stubEnv("EDIT_SESSION_SECRET", "p".repeat(32));
    const response = await run("/work/only-a-draft", `__prerender_bypass=x; edit_session=${issueSession()}`);
    expect(response.headers.get("x-middleware-next")).toBe("1");
  });
});

describe("proxy: edit gate", () => {
  beforeEach(() => {
    vi.stubEnv("EDIT_SESSION_SECRET", "p".repeat(32));
  });

  it.each([
    ["/edit", "%2Fedit"],
    ["/edit/work/digital-dividend", "%2Fedit%2Fwork%2Fdigital-dividend"],
  ])("sends %s to sign-in when signed out, carrying it as next", async (path, next) => {
    const response = await run(path);
    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toBe(`http://localhost:3000/edit/sign-in?next=${next}`);
  });

  it("lets the sign-in page through, so there's no redirect loop", async () => {
    expect((await run("/edit/sign-in")).headers.get("x-middleware-next")).toBe("1");
  });

  it.each(["/api/edit", "/api/edit/session"])("answers %s with 401 when signed out", async (path) => {
    const response = await run(path);
    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({ error: "Unauthorized" });
  });

  it.each(["/edit", "/edit/some-slug", "/api/edit/session"])("lets %s through with a valid session", async (path) => {
    expect((await run(path, `edit_session=${issueSession()}`)).headers.get("x-middleware-next")).toBe("1");
  });

  it("refuses a forged, expired, other-secret, throttle or visitor cookie", async () => {
    const expired = issueSession(Date.now() - 13 * 60 * 60 * 1000);
    const throttle = issueThrottle(9_999_999_999);
    const elsewhere = issueSession(Date.now(), { EDIT_SESSION_SECRET: "q".repeat(32) });
    for (const value of ["9999999999.forged", expired, throttle, elsewhere, issueVisitor("v1")]) {
      expect((await run("/edit", `edit_session=${value}`)).status).toBe(307);
    }
  });

  it("stays shut without a session secret, even for a once-valid cookie", async () => {
    const token = issueSession();
    vi.stubEnv("EDIT_SESSION_SECRET", "");
    // Next patches console.error with a hook that only works inside its own runtime.
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect((await run("/edit", `edit_session=${token}`)).status).toBe(307);
  });
});

/**
 * Last in the file: the proxy believes the store's answer about the whole site for 15 seconds, so each test here starts
 * a minute after the one before, on a clock of its own, and the last one leaves the site open.
 */
describe("proxy: the whole site", () => {
  let clock = Date.now();
  beforeEach(() => {
    vi.stubEnv("EDIT_SESSION_SECRET", "p".repeat(32));
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime((clock += 60_000));
  });
  const close = (closed: boolean) => fsLockedStore(lockedDir).setSiteClosed(closed);
  const PAGES = ["/", "/work", "/photography", "/work/sample-field-notes", `/work/${BUILT.hidden}`, "/work/no-such-case-study", "/under-construction"];

  it("open: pages go through as ever, and the Under construction page is a 404 to a visitor", async () => {
    for (const path of ["/", "/work", "/photography"]) expect((await run(path)).headers.get("x-middleware-next")).toBe("1");
    const response = await run("/under-construction");
    expect(getRewrittenUrl(response)).toBe("http://localhost:3000/404");
    expect(response.status).toBe(404);
    // The editor can look at it.
    expect((await run("/under-construction", `edit_session=${issueSession()}`)).headers.get("x-middleware-next")).toBe("1");
  });

  it("locked: every address shows Under construction to a visitor, a hidden study's link too, as a 503 no cache keeps", async () => {
    await close(true);
    for (const path of [...PAGES, "/work?x=1", "/work.rsc", "/work/sample-field-notes.segments/_full.segment.rsc"]) {
      const response = await run(path, `locked_visitor=${issueVisitor("v1")}`);
      expect(getRewrittenUrl(response), path).toBe("http://localhost:3000/under-construction");
      expect(response.status, path).toBe(503);
      expect(response.headers.get("cache-control")).toBe("private, no-store");
      expect(response.headers.get("x-robots-tag")).toBe("noindex, nofollow");
      expect(response.headers.get("retry-after")).toBe("3600");
    }
  });

  it("the sitemap: through on an open site, Under construction on a locked one as every public address is, and the editor still gets it", async () => {
    expect((await run("/sitemap.xml")).headers.get("x-middleware-next")).toBe("1");
    await close(true);
    vi.setSystemTime((clock += 60_000));
    for (const cookie of [undefined, `${VISITOR_COOKIE}=${issueVisitor("v1")}`, "edit_session=9999999999.forged"]) {
      const response = await run("/sitemap.xml", cookie);
      expect(getRewrittenUrl(response)).toBe("http://localhost:3000/under-construction");
      expect(response.status).toBe(503);
      expect(response.headers.get("retry-after")).toBe("3600");
      expect(response.headers.get("cache-control")).toBe("private, no-store");
      expect(response.headers.get("x-robots-tag")).toBe("noindex, nofollow");
    }
    expect((await run("/sitemap.xml", `edit_session=${issueSession()}`)).headers.get("x-middleware-next")).toBe("1");
  });

  it("locked: a study behind the password still asks for it at its own address, and nothing else opens with it", async () => {
    await lock("proxy-test-site-locked");
    await close(true);
    for (const [path, to] of [["/work/proxy-test-site-locked", "~proxy-test-site-locked"], ["/work/proxy-test-site-locked?wrong=1", "~proxy-test-site-locked?wrong=1"], ["/work/proxy-test-site-locked.rsc", "~proxy-test-site-locked"]]) {
      const response = await run(path);
      expect(getRewrittenUrl(response), path).toBe(`http://localhost:3000/work/${to}`);
      expect(response.status, path).toBe(200);
      expect(response.headers.get("cache-control")).toBe("private, no-store");
      expect(response.headers.get("x-robots-tag")).toBe("noindex, nofollow");
    }
    // The password's cookie opens no page that isn't behind the password.
    for (const path of ["/", "/work", "/work/sample-field-notes", `/work/${BUILT.hidden}`]) {
      expect(getRewrittenUrl(await run(path, `${VISITOR_COOKIE}=${issueVisitor("v1")}`)), path).toBe("http://localhost:3000/under-construction");
    }
  });

  it("a photo of the photography page: open to everyone on an open site, the 404 page to a visitor on a locked one, kept by no cache", async () => {
    const photo = "/media/photography/0123456789abcdef01234567.webp";
    expect((await run(photo)).headers.get("x-middleware-next")).toBe("1");
    await close(true);
    vi.setSystemTime((clock += 60_000));
    for (const path of [photo, photo.replace(".webp", "-640.avif")]) {
      const response = await run(path, `locked_visitor=${issueVisitor("v1")}`);
      // The site's own 404 page, the designed one, and no cache keeps the answer.
      expect(getRewrittenUrl(response), path).toBe("http://localhost:3000/404");
      expect(response.status, path).toBe(404);
      expect(response.headers.get("cache-control")).toBe("private, no-store");
      expect(response.headers.get("x-robots-tag")).toBe("noindex, nofollow");
    }
    // The editor, signed in, still sees the photos, in edit mode and on the page.
    expect((await run(photo, `edit_session=${issueSession()}`)).headers.get("x-middleware-next")).toBe("1");
    await close(false);
    vi.setSystemTime((clock += 60_000));
    expect((await run(photo)).headers.get("x-middleware-next")).toBe("1");
  });

  it("locked: the editor, signed in, sees the site as it is, and the way in stays open", async () => {
    await close(true);
    const cookie = `edit_session=${issueSession()}`;
    for (const path of ["/", "/work", "/work/sample-field-notes", "/under-construction"]) expect((await run(path, cookie)).headers.get("x-middleware-next"), path).toBe("1");
    expect((await run("/edit/sign-in")).headers.get("x-middleware-next")).toBe("1");
    expect((await run("/edit")).status).toBe(307);
    // A forged session is a visitor.
    expect((await run("/", "edit_session=9999999999.forged")).status).toBe(503);
  });

  it("believes the store for 15 seconds: a lock or an unlock reaches every visitor within that time", async () => {
    expect((await run("/")).status).toBe(200);
    await close(true);
    vi.setSystemTime((clock += 14_000));
    expect((await run("/")).status).toBe(200);
    vi.setSystemTime((clock += 2_000));
    expect((await run("/")).status).toBe(503);
    await close(false);
    vi.setSystemTime((clock += 14_000));
    expect((await run("/")).status).toBe(503);
    vi.setSystemTime((clock += 2_000));
    expect((await run("/")).status).toBe(200);
  });

  it("keeps the last answer when the store fails or hangs: a locked site stays locked, an open one stays up", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    await close(true);
    expect((await run("/")).status).toBe(503);
    vi.setSystemTime((clock += 60_000));
    stand.in = { siteClosed: () => Promise.reject(new Error("store down")) } as unknown as LockedStore;
    expect((await run("/")).status).toBe(503);
    stand.in = undefined;
    await close(false);
    vi.setSystemTime((clock += 60_000));
    expect((await run("/")).status).toBe(200);
    vi.setSystemTime((clock += 60_000));
    vi.useFakeTimers();
    vi.setSystemTime(clock);
    stand.in = { siteClosed: () => new Promise<boolean>(() => {}) } as unknown as LockedStore;
    const pending = run("/");
    await vi.advanceTimersByTimeAsync(1300);
    expect((await pending).status).toBe(200);
  });
});

/**
 * The photography page behind the password (Bernardo, Dec 27, 2026). The proxy believes the store for 15 seconds, so
 * each test starts a minute after the one before.
 */
describe("proxy: the photography page behind the password", () => {
  let clock = Date.now() + 3_600_000;
  beforeEach(() => {
    vi.stubEnv("EDIT_SESSION_SECRET", "p".repeat(32));
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime((clock += 60_000));
  });
  const store = () => fsLockedStore(lockedDir);
  const photo = "/media/photography/0123456789abcdef01234567.webp";
  const later = () => vi.setSystemTime((clock += 60_000));

  it("open: the page, its later pages and its photos go through, and the locked page's own address is not found", async () => {
    for (const path of ["/photography", "/photography/2", photo]) expect((await run(path)).headers.get("x-middleware-next"), path).toBe("1");
    for (const cookie of [undefined, `edit_session=${issueSession()}`]) {
      const response = await run("/photography/~1", cookie);
      expect(getRewrittenUrl(response)).toBe("http://localhost:3000/404");
      expect(response.status).toBe(404);
    }
  });

  it("locked: every page of the roll goes to the page that asks for the password, kept by no cache, its copies for links too", async () => {
    await store().setPhotosClosed(true);
    for (const [path, to] of [["/photography", "~1"], ["/photography/2", "~2"], ["/photography?wrong=1", "~1?wrong=1"], ["/photography.rsc", "~1"]]) {
      const response = await run(path);
      expect(getRewrittenUrl(response), path).toBe(`http://localhost:3000/photography/${to}`);
      expect(response.status, path).toBe(200);
      expect(response.headers.get("cache-control")).toBe("private, no-store");
      expect(response.headers.get("x-robots-tag")).toBe("noindex, nofollow");
    }
    // Nothing else is touched, and the editor sees the page as it is.
    for (const path of ["/", "/work"]) expect((await run(path)).headers.get("x-middleware-next"), path).toBe("1");
    expect((await run("/photography", `edit_session=${issueSession()}`)).headers.get("x-middleware-next")).toBe("1");
    await store().setPhotosClosed(false);
    later();
    expect((await run("/photography")).headers.get("x-middleware-next")).toBe("1");
  });

  it("locked: a photo's own address is the 404 page without the password as it is now, and the photo with it", async () => {
    const { version } = await store().setPassword("scrypt:1:1:1:c2FsdA:aGFzaGhhc2hoYXNoaGFzaA");
    await store().setPhotosClosed(true);
    for (const cookie of [undefined, `${VISITOR_COOKIE}=${issueVisitor("an-older-password")}`, `${VISITOR_COOKIE}=forged`]) {
      const response = await run(photo, cookie);
      expect(getRewrittenUrl(response)).toBe("http://localhost:3000/404");
      expect(response.status).toBe(404);
      expect(response.headers.get("cache-control")).toBe("private, no-store");
    }
    expect((await run(photo, `${VISITOR_COOKIE}=${issueVisitor(version)}`)).headers.get("x-middleware-next")).toBe("1");
    expect((await run(photo, `edit_session=${issueSession()}`)).headers.get("x-middleware-next")).toBe("1");
    // A changed password closes the photos to the old one's cookie once the store is asked again.
    await store().setPassword("scrypt:1:1:1:c2FsdA:b3RoZXJvdGhlcm90aGVyb3Ro");
    later();
    expect((await run(photo, `${VISITOR_COOKIE}=${issueVisitor(version)}`)).status).toBe(404);
    await store().setPhotosClosed(false);
  });

  it("opens through the whole site's lock: the page still asks for the password and the photos open with it, while the rest is Under construction", async () => {
    const { version } = await store().setPassword("scrypt:1:1:1:c2FsdA:aGFzaGhhc2hoYXNoaGFzaA");
    await store().setPhotosClosed(true);
    await store().setSiteClosed(true);
    const cookie = `${VISITOR_COOKIE}=${issueVisitor(version)}`;
    for (const with_ of [undefined, cookie]) {
      for (const [path, to] of [["/photography", "~1"], ["/photography/2", "~2"]]) {
        const response = await run(path, with_);
        expect(getRewrittenUrl(response), path).toBe(`http://localhost:3000/photography/${to}`);
        expect(response.status, path).toBe(200);
      }
      expect(getRewrittenUrl(await run("/", with_))).toBe("http://localhost:3000/under-construction");
    }
    expect((await run(photo)).status).toBe(404);
    expect((await run(photo, cookie)).headers.get("x-middleware-next")).toBe("1");
    // Photography unlocked while the site stays locked: Under construction again, and no photo.
    await store().setPhotosClosed(false);
    later();
    expect(getRewrittenUrl(await run("/photography", cookie))).toBe("http://localhost:3000/under-construction");
    expect((await run(photo, cookie)).status).toBe(404);
    await store().setSiteClosed(false);
  });
});
