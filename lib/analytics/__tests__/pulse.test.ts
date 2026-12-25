import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GET, POST } from "../../../app/api/pulse/[...path]/route";
import { inEditor } from "../site-analytics";

const sent = vi.fn<typeof fetch>();
beforeEach(() => {
  sent.mockReset().mockImplementation(async () => new Response("ok", { headers: { "content-type": "text/plain", "set-cookie": "theirs=1" } }));
  vi.stubGlobal("fetch", sent);
});
afterEach(() => vi.unstubAllGlobals());

const ask = (path: string, init: { method?: string; body?: string; headers?: Record<string, string> } = {}) => {
  const request = new NextRequest(`https://site.test/api/pulse/${path}`, init);
  const params = Promise.resolve({ path: request.nextUrl.pathname.split("/").slice(3) });
  return (init.method === "POST" ? POST : GET)(request, { params });
};
const url = () => String(sent.mock.calls[0][0]);
const headers = () => new Headers(sent.mock.calls[0][1]?.headers);

describe("PostHog through the site's own address", () => {
  it("sends events to PostHog's US host with the query and body as they came", async () => {
    const answer = await ask("e?compression=gzip-js", { method: "POST", body: "packed", headers: { "content-type": "text/plain" } });
    expect(url()).toBe("https://us.i.posthog.com/e?compression=gzip-js");
    expect(new TextDecoder().decode(sent.mock.calls[0][1]?.body as ArrayBuffer)).toBe("packed");
    expect(answer.status).toBe(200);
    expect(answer.headers.get("set-cookie")).toBeNull();
  });

  it.each(["static/recorder.js", "array/phc_x/config.js"])("reads %s from the assets host", async (path) => {
    await ask(path);
    expect(url()).toBe(`https://us-assets.i.posthog.com/${path}`);
  });

  it("never passes on a cookie or a credential", async () => {
    await ask("e", { method: "POST", body: "x", headers: { cookie: "study_visitor=secret; other=1", authorization: "Bearer secret", "user-agent": "Test", "x-forwarded-for": "203.0.113.7" } });
    expect(headers().get("cookie")).toBeNull();
    expect(headers().get("authorization")).toBeNull();
    expect(headers().get("user-agent")).toBe("Test");
    expect(headers().get("x-forwarded-for")).toBe("203.0.113.7");
  });

  it("sends nothing for the signed-in editor", async () => {
    expect((await ask("e", { method: "POST", body: "x", headers: { cookie: "edit_session=token" } })).status).toBe(204);
    expect(sent).not.toHaveBeenCalled();
  });

  it("sends no replay for a visitor who opened the locked studies, but counts the visit", async () => {
    const cookie = "study_visitor=token";
    expect((await ask("s", { method: "POST", body: "x", headers: { cookie } })).status).toBe(204);
    expect(sent).not.toHaveBeenCalled();
    await ask("e", { method: "POST", body: "x", headers: { cookie } });
    expect(sent).toHaveBeenCalledOnce();
  });

  it("answers 502 when PostHog can't be reached", async () => {
    sent.mockRejectedValue(new Error("down"));
    expect((await ask("flags", { method: "POST", body: "x" })).status).toBe(502);
  });

  it("stays out of the editor", () => {
    expect([inEditor("/edit"), inEditor("/edit/work/a"), inEditor("/"), inEditor("/editorial")]).toEqual([true, true, false, false]);
  });
});
