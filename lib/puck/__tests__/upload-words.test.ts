import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@vercel/blob/client", () => ({ uploadPresigned: vi.fn(async () => ({})) }));

/**
 * What an upload says when it fails. Two GIFs the server couldn't prepare said "Check you're signed in" (Bernardo,
 * Dec 28, 2026), which sent him looking in the wrong place.
 */
describe("upload's words", () => {
  afterEach(() => vi.unstubAllGlobals());
  const answers = (status: number, body: unknown) =>
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string, init?: RequestInit) =>
        url.endsWith("/upload") && !init ? new Response(JSON.stringify({ mode: "blob" })) : new Response(typeof body === "string" ? body : JSON.stringify(body), { status }),
      ),
    );
  const send = async () => (await import("../media-fields")).upload("study", new File(["x"], "long.gif", { type: "image/gif" }));

  it("says the site couldn't prepare the image when the server fails on it, and nothing about signing in", async () => {
    const { SERVER_FAILED } = await import("../media-fields");
    answers(500, "Internal Server Error");
    expect(await send()).toBe(SERVER_FAILED);
    expect(SERVER_FAILED).not.toMatch(/signed in/);
    answers(504, "");
    expect(await send()).toBe(SERVER_FAILED);
  });

  it("keeps the server's own words when it gives any, and the signed out line for a 401", async () => {
    answers(413, { error: "That animation is more than the site can prepare." });
    expect(await send()).toBe("That animation is more than the site can prepare.");
    answers(401, {});
    expect(await send()).toMatch(/signed out/);
  });
});
