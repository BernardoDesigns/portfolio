import { NextRequest } from "next/server";
import { getRewrittenUrl, isRewrite, unstable_doesMiddlewareMatch } from "next/experimental/testing/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { issueSession, issueThrottle } from "../auth/tokens";
import { loadAllCaseStudies } from "../content/repo";
import { config, proxy } from "../../proxy";

const run = (path: string, cookie?: string) =>
  proxy(new NextRequest(`http://localhost:3000${path}`, cookie ? { headers: { cookie } } : {}));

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

  it("lets a public slug through", () => {
    expect(isRewrite(run("/work/sample-field-notes"))).toBe(false);
  });

  it("lets a hidden study's link through", () => {
    const hidden = loadAllCaseStudies().find((study) => study.root.props.hidden && !study.root.props.offSite);
    // Real studies come and go: with none hidden there is nothing to ask here, and lib/content covers the rule.
    if (hidden) expect(isRewrite(run(`/work/${hidden.slug}`))).toBe(false);
  });

  it("rewrites an unknown slug to a path no route matches, so Next answers 404", () => {
    const response = run("/work/no-such-case-study");
    expect(isRewrite(response)).toBe(true);
    expect(getRewrittenUrl(response)).toBe("http://localhost:3000/404");
  });

  it("treats an escaped slug as unknown, since public slugs are plain words", () => {
    expect(getRewrittenUrl(run("/work/%E0%A4%A"))).toBe("http://localhost:3000/404");
  });
});

describe("proxy: edit gate", () => {
  beforeEach(() => {
    vi.unstubAllEnvs();
    vi.stubEnv("EDIT_SESSION_SECRET", "p".repeat(32));
  });

  it.each([
    ["/edit", "%2Fedit"],
    ["/edit/work/digital-dividend", "%2Fedit%2Fwork%2Fdigital-dividend"],
  ])("sends %s to sign-in when signed out, carrying it as next", (path, next) => {
    const response = run(path);
    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toBe(`http://localhost:3000/edit/sign-in?next=${next}`);
  });

  it("lets the sign-in page through, so there's no redirect loop", () => {
    expect(run("/edit/sign-in").headers.get("x-middleware-next")).toBe("1");
  });

  it.each(["/api/edit", "/api/edit/session"])("answers %s with 401 when signed out", async (path) => {
    const response = run(path);
    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({ error: "Unauthorized" });
  });

  it.each(["/edit", "/edit/some-slug", "/api/edit/session"])("lets %s through with a valid session", (path) => {
    expect(run(path, `edit_session=${issueSession()}`).headers.get("x-middleware-next")).toBe("1");
  });

  it("refuses a forged, expired, other-secret or throttle cookie", () => {
    const expired = issueSession(Date.now() - 13 * 60 * 60 * 1000);
    const throttle = issueThrottle(9_999_999_999);
    const elsewhere = issueSession(Date.now(), { EDIT_SESSION_SECRET: "q".repeat(32) });
    for (const value of ["9999999999.forged", expired, throttle, elsewhere]) {
      expect(run("/edit", `edit_session=${value}`).status).toBe(307);
    }
  });

  it("stays shut without a session secret, even for a once-valid cookie", () => {
    const token = issueSession();
    vi.stubEnv("EDIT_SESSION_SECRET", "");
    // Next patches console.error with a hook that only works inside its own runtime.
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect(run("/edit", `edit_session=${token}`).status).toBe(307);
  });
});
