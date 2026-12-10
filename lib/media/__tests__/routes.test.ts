import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import sharp from "sharp";
import { beforeEach, describe, expect, it, vi } from "vitest";

const cookie = vi.hoisted(() => ({ value: undefined as string | undefined }));
vi.mock("next/cache", () => ({ io: async () => {} }));
vi.mock("next/headers", () => ({
  cookies: async () => ({ get: () => (cookie.value ? { value: cookie.value } : undefined) }),
}));
const { POST } = await import("@/app/api/edit/media/route");
const { GET } = await import("@/app/api/edit/media/[slug]/[name]/route");
const { issueSession } = await import("../../auth/tokens");
const { MAX_UPLOAD_BYTES } = await import("../image");

let dir: string;
beforeEach(async () => {
  vi.stubEnv("EDIT_SESSION_SECRET", "k".repeat(32));
  vi.stubEnv("STORE", "fs");
  dir = await fs.mkdtemp(path.join(os.tmpdir(), "media-routes-"));
  vi.stubEnv("STORE_FS_MEDIA_DIR", dir);
  cookie.value = issueSession();
});

const jpeg = () => sharp({ create: { width: 900, height: 600, channels: 3, background: "#c0ffee" } }).jpeg().toBuffer();
function upload(file: Blob | string | null, slug = "sample-field-notes") {
  const body = new FormData();
  body.set("slug", slug);
  if (file !== null) body.set("file", file);
  return POST(new Request("http://localhost/api/edit/media", { method: "POST", body }));
}
const serve = (slug: string, name: string) =>
  GET(new Request(`http://localhost/media/${slug}/${name}`), { params: Promise.resolve({ slug, name }) });
const stored = async () => (await fs.readdir(dir, { recursive: true })).filter((f) => f.includes("."));

describe("POST /api/edit/media", () => {
  it("stores the re-encoded image under its hash and answers src, width and height", async () => {
    const response = await upload(new Blob([await jpeg()], { type: "image/jpeg" }));
    const answer = await response.json();
    expect(answer).toEqual({ src: expect.stringMatching(/^\/media\/sample-field-notes\/[0-9a-f]{24}\.webp$/), width: 900, height: 600 });
    expect(await stored()).toEqual([`sample-field-notes/${answer.src.split("/").pop()}`]);
  });

  it("stores the same image once when it's uploaded twice", async () => {
    const bytes = await jpeg();
    const first = await (await upload(new Blob([bytes]))).json();
    const second = await (await upload(new Blob([bytes]))).json();
    expect(second.src).toBe(first.src);
    expect(await stored()).toHaveLength(1);
  });

  it("refuses a file that isn't a JPEG, PNG, WebP or AVIF, whatever its name or type claims", async () => {
    const response = await upload(new File(["GIF89a not really"], "photo.jpg", { type: "image/jpeg" }));
    expect(response.status).toBe(415);
    expect((await response.json()).error).toMatch(/JPEG, PNG, WebP or AVIF/);
    expect(await stored()).toEqual([]);
  });

  it("refuses over 8 MB, saying the size plainly", async () => {
    const response = await upload(new Blob([Buffer.alloc(MAX_UPLOAD_BYTES + 500_000)]));
    expect(response.status).toBe(413);
    expect(await response.json()).toEqual({ error: "That file is 8.5 MB. Images can be up to 8 MB." });
  });

  it("refuses a body declared over the cap without reading it", async () => {
    const formData = vi.fn();
    const request = { headers: new Headers({ "content-length": "50000000" }), formData } as unknown as Request;
    const response = await POST(request);
    expect(response.status).toBe(413);
    expect(await response.json()).toEqual({ error: "That file is 50.0 MB. Images can be up to 8 MB." });
    expect(formData).not.toHaveBeenCalled();
  });

  it("refuses a bad slug or a missing file", async () => {
    expect((await upload(new Blob([await jpeg()]), "../etc")).status).toBe(400);
    expect((await upload(null)).status).toBe(400);
    expect(await stored()).toEqual([]);
  });

  it("refuses without a session", async () => {
    cookie.value = undefined;
    expect((await upload(new Blob([await jpeg()]))).status).toBe(401);
    expect(await stored()).toEqual([]);
  });
});

describe("GET /media/<slug>/<name> (a draft's image)", () => {
  it("serves an uploaded image to the editor, with its type", async () => {
    const { src } = await (await upload(new Blob([await jpeg()]))).json();
    const [, , slug, name] = src.split("/");
    const response = await serve(slug, name);
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("image/webp");
    expect(response.headers.get("cache-control")).toMatch(/^private/);
    expect((await sharp(Buffer.from(await response.arrayBuffer())).metadata()).width).toBe(900);
  });

  it("never serves a draft's image signed out", async () => {
    const { src } = await (await upload(new Blob([await jpeg()]))).json();
    cookie.value = undefined;
    const [, , slug, name] = src.split("/");
    expect((await serve(slug, name)).status).toBe(401);
  });

  it("404s an unknown or malformed name without touching the disk outside the folder", async () => {
    expect((await serve("sample-field-notes", `${"0".repeat(24)}.webp`)).status).toBe(404);
    expect((await serve("sample-field-notes", "../../etc/passwd")).status).toBe(404);
    // A good name under a bad slug: the slug check alone refuses it.
    expect((await serve("..", `${"0".repeat(24)}.webp`)).status).toBe(404);
  });
});
