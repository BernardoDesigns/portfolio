import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { NextRequest } from "next/server";
import { getRewrittenUrl, isRewrite, unstable_doesMiddlewareMatch } from "next/experimental/testing/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { issueSession, issueThrottle, issueVisitor } from "../auth/tokens";
import type { CaseStudy } from "../content/schema";
import type { LockedStore } from "../stores";

/** The build's studies, with two the tests own: one in the public lists, one hidden, as an older build would still have them. */
const BUILT = { listed: "proxy-test-listed", hidden: "proxy-test-hidden" };
vi.mock("../content/repo", async (original) => {
  const repo = await original<typeof import("../content/repo")>();
  const as = (slug: string, hidden: boolean): CaseStudy => {
    const study = structuredClone(repo.getCaseStudy("sample-field-notes")!);
    return { ...study, slug, root: { props: { ...study.root.props, hidden } } };
  };
  return { ...repo, loadAllCaseStudies: () => [...repo.loadAllCaseStudies(), as("proxy-test-listed", false), as("proxy-test-hidden", true)] };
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
    ["/work", false],
    ["/work/x/y", false],
    ["/", false],
    ["/edit", true],
    ["/edit/sign-in", true],
    ["/edit/some-slug", true],
    ["/api/edit", true],
    ["/api/edit/session", true],
    ["/api/editor/x", true],
    ["/api/other", false],
    ["/editorial", false],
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
    const response = await run("/work/locked-only-here?wrong");
    expect(getRewrittenUrl(response)).toBe("http://localhost:3000/work/~locked-only-here?wrong");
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

  it("never asks the private store about a study in the build's public lists", async () => {
    const has = vi.fn<LockedStore["has"]>(async () => true);
    stand.in = failing(has);
    expect((await run(`/work/${BUILT.listed}`)).headers.get("x-middleware-next")).toBe("1");
    expect(has).not.toHaveBeenCalled();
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
    expect((await run("/work/sample-field-notes")).headers.get("x-middleware-next")).toBe("1");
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
