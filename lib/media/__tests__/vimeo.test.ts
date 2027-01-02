import fs from "node:fs";
import path from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";

const cookie = vi.hoisted(() => ({ value: undefined as string | undefined }));
vi.mock("next/cache", () => ({ io: async () => {}, cacheLife: () => {} }));
vi.mock("next/headers", () => ({
  cookies: async () => ({ get: () => (cookie.value ? { value: cookie.value } : undefined) }),
}));
const { GET } = await import("@/app/api/edit/vimeo/route");
const { parseVimeo } = await import("../vimeo");
const { issueSession } = await import("../../auth/tokens");

// The shape Vimeo really sends (checked against 201476928, Dec 10): the embed box differs from the frame.
const OEMBED = {
  video_id: 201476928,
  title: "A sample",
  width: 1920,
  height: 1080,
  thumbnail_url: "https://i.vimeocdn.com/video/1-d_1280",
  thumbnail_width: 1280,
  thumbnail_height: 720,
};
const fetchMock = vi.fn<typeof fetch>();

beforeEach(() => {
  vi.stubEnv("EDIT_SESSION_SECRET", "k".repeat(32));
  vi.stubEnv("VIMEO_OEMBED_FAKE", "");
  vi.stubGlobal("fetch", fetchMock);
  fetchMock.mockReset();
  cookie.value = issueSession();
});

const ask = async (link: string) => {
  const response = await GET(new Request(`http://localhost/api/edit/vimeo?link=${encodeURIComponent(link)}`));
  return { status: response.status, body: await response.json() };
};

describe("parseVimeo", () => {
  it.each([
    ["201476928", { id: "201476928", hash: "" }],
    ["https://vimeo.com/201476928", { id: "201476928", hash: "" }],
    ["vimeo.com/201476928", { id: "201476928", hash: "" }],
    ["https://vimeo.com/channels/staffpicks/201476928", { id: "201476928", hash: "" }],
    ["https://vimeo.com/201476928/ab12cd", { id: "201476928", hash: "ab12cd" }],
    ["https://player.vimeo.com/video/201476928?h=ab12cd", { id: "201476928", hash: "ab12cd" }],
    ["https://vimeo.com/201476928/1234567890", { id: "201476928", hash: "1234567890" }],
    ["https://vimeo.com/showcase/9876543/video/201476928", { id: "201476928", hash: "" }],
    ["https://vimeo.com/channels/1234567/201476928", { id: "201476928", hash: "" }],
    ["https://vimeo.com/groups/12345/videos/201476928", { id: "201476928", hash: "" }],
  ])("reads %s", (input, expected) => expect(parseVimeo(input)).toEqual(expected));

  it.each(["", "hello", "https://youtube.com/watch?v=201476928", "https://vimeo.com/about", "javascript:alert(201476928)", "https://evil.com/vimeo.com/1", "https://vimeo.com/showcase/9876543"])(
    "refuses %s",
    (input) => expect(parseVimeo(input)).toBeNull(),
  );
});

describe("GET /api/edit/vimeo", () => {
  it("answers id, title, size and thumbnail from Vimeo's public oEmbed, without a token", async () => {
    fetchMock.mockResolvedValue(Response.json(OEMBED));
    expect(await ask("https://vimeo.com/201476928")).toEqual({
      status: 200,
      body: { id: "201476928", hash: "", title: "A sample", width: 1280, height: 720, thumbnail: OEMBED.thumbnail_url },
    });
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("https://vimeo.com/api/oembed.json?url=https%3A%2F%2Fvimeo.com%2F201476928&width=1280");
    expect(Object.keys(init ?? {})).toEqual(["signal"]); // no headers, no token
  });

  it("says plainly when the video is private or missing", async () => {
    fetchMock.mockResolvedValueOnce(new Response("", { status: 404 }));
    expect(await ask("201476928")).toEqual({ status: 404, body: { error: expect.stringMatching(/^No public Vimeo video has that link/) } });
    fetchMock.mockResolvedValueOnce(new Response("", { status: 403 }));
    expect(await ask("201476928")).toEqual({ status: 403, body: { error: expect.stringMatching(/privacy settings/) } });
  });

  it("says so when Vimeo doesn't answer, or answers something that isn't oEmbed", async () => {
    fetchMock.mockRejectedValueOnce(new Error("offline"));
    expect(await ask("201476928")).toEqual({ status: 502, body: { error: "Vimeo didn't answer. Try again in a minute." } });
    fetchMock.mockResolvedValueOnce(new Response("<html>maintenance</html>", { status: 200 }));
    expect(await ask("201476928")).toEqual({ status: 502, body: { error: "Vimeo didn't answer. Try again in a minute." } });
    expect(fetchMock.mock.calls[0][1]?.signal).toBeInstanceOf(AbortSignal);
  });

  it("refuses a link that isn't Vimeo without calling anyone", async () => {
    expect(await ask("https://youtube.com/watch?v=1")).toEqual({ status: 400, body: { error: "That isn't a Vimeo link or video id." } });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("refuses without a session", async () => {
    cookie.value = undefined;
    expect((await ask("201476928")).status).toBe(401);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("with VIMEO_OEMBED_FAKE=1 answers the sample and nothing else, offline, and never on Vercel", async () => {
    vi.stubEnv("VIMEO_OEMBED_FAKE", "1");
    expect((await ask("https://vimeo.com/201476928")).body).toMatchObject({ id: "201476928", title: "Sample video (faked)" });
    expect((await ask("1")).status).toBe(404);
    expect(fetchMock).not.toHaveBeenCalled();
    vi.stubEnv("VERCEL_ENV", "production");
    fetchMock.mockResolvedValue(Response.json(OEMBED));
    expect((await ask("201476928")).body.title).toBe("A sample");
  });
});

describe("public pages never call Vimeo", () => {
  it("only the editor's route and the publish checks import lib/media/vimeo, and only the editor's actions run those checks", () => {
    const root = path.resolve(import.meta.dirname, "../../..");
    const files = ["app", "components", "lib"].flatMap((dir) =>
      fs.readdirSync(path.join(root, dir), { recursive: true, encoding: "utf8" }).map((f) => path.join(dir, f)),
    );
    const importersOf = (module: RegExp) =>
      files.filter((f) => /\.tsx?$/.test(f) && !f.includes("__tests__") && module.test(fs.readFileSync(path.join(root, f), "utf8")));
    expect(importersOf(/(media\/|\.\/)vimeo["']/)).toEqual(["app/api/edit/vimeo/route.ts", "lib/content/publish-checks.ts"]);
    // studies.ts and lock-publish.ts only read mediaIn (a duplicate's images, a lock's); proofread.ts runs the checks to
    // read what the publish would send; all run in signed-in server actions.
    expect(importersOf(/publish-checks["']/)).toEqual(["lib/edit/actions.ts", "lib/edit/lock-publish.ts", "lib/edit/proofread.ts", "lib/edit/studies.ts"]);
  });
});
