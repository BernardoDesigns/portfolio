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
const roll = vi.hoisted(() => ({ photos: undefined as { src: string; alt: string; width: number; height: number }[] | undefined }));
vi.mock("@/lib/content/site", () => ({ getSiteSettings: () => ({ photography: roll.photos ? { photos: roll.photos } : undefined }) }));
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
    // The base, its AVIF, and AVIF + WebP at each width under its 900.
    const hash = answer.src.split("/").pop().slice(0, 24);
    const names = [`${hash}.webp`, `${hash}.avif`, `${hash}-640.avif`, `${hash}-640.webp`];
    expect((await stored()).sort()).toEqual(names.map((name) => `sample-field-notes/${name}`).sort());
  });

  it("stores the same image once when it's uploaded twice", async () => {
    const bytes = await jpeg();
    const first = await (await upload(new Blob([bytes]))).json();
    const second = await (await upload(new Blob([bytes]))).json();
    expect(second.src).toBe(first.src);
    expect(await stored()).toHaveLength(4);
  });

  it("refuses a file that isn't a JPEG, PNG, WebP, AVIF or GIF, whatever its name or type claims", async () => {
    const response = await upload(new File(["GIF89a not really"], "photo.jpg", { type: "image/jpeg" }));
    expect(response.status).toBe(415);
    expect((await response.json()).error).toMatch(/JPEG, PNG, WebP, AVIF or GIF/);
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

describe("an animated GIF, from upload to the editor's page", () => {
  it("is stored as an animated WebP with its smaller copies and its first frame, and no AVIF", async () => {
    const frame = (background: string) => sharp({ create: { width: 900, height: 600, channels: 3, background } }).png().toBuffer();
    const gif = await sharp(await Promise.all(["#f00", "#0f0"].map(frame)), { join: { animated: true } }).gif().toBuffer();
    const answer = await (await upload(new Blob([new Uint8Array(gif)], { type: "image/gif" }))).json();
    expect(answer).toEqual({ src: expect.stringMatching(/^\/media\/sample-field-notes\/[0-9a-f]{24}-anim\.webp$/), width: 900, height: 600 });
    const hash = answer.src.split("/").pop().slice(0, 24);
    expect((await stored()).sort()).toEqual([`${hash}-anim.webp`, `${hash}-anim-640.webp`, `${hash}-anim-still.webp`].map((name) => `sample-field-notes/${name}`).sort());
    const small = await serve("sample-field-notes", `${hash}-anim-640.webp`);
    expect(small.headers.get("content-type")).toBe("image/webp");
    expect(await sharp(Buffer.from(await small.arrayBuffer())).metadata()).toMatchObject({ width: 640, pages: 2 });
    const still = await serve("sample-field-notes", `${hash}-anim-still.webp`);
    expect((await sharp(Buffer.from(await still.arrayBuffer())).metadata()).pages ?? 1).toBe(1);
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

const { GET: mode, POST: presign } = await import("@/app/api/edit/media/upload/route");
const { isOriginalPath } = await import("../limits");

describe("GET /media/photography/<name> (the photography page's own photos)", () => {
  it("serves a published photo and its copies to anyone, for a shared cache to keep, and nothing else of the page's uploads", async () => {
    roll.photos = undefined;
    const { src, width, height } = await (await upload(new Blob([await jpeg()], { type: "image/jpeg" }), "photography")).json();
    const other = await (await upload(new Blob([await sharp({ create: { width: 700, height: 500, channels: 3, background: "#123456" } }).jpeg().toBuffer()], { type: "image/jpeg" }), "photography")).json();
    const name = src.split("/").pop() as string;
    cookie.value = undefined;
    // Uploaded, not published: a draft's image like any other.
    expect((await serve("photography", name)).status).toBe(401);
    roll.photos = [{ src, alt: "", width, height }];
    for (const file of [name, name.replace(".webp", ".avif"), name.replace(".webp", "-640.webp")]) {
      const response = await serve("photography", file);
      expect(response.status).toBe(200);
      expect(response.headers.get("cache-control")).toBe("public, max-age=31536000, s-maxage=31536000, immutable");
    }
    expect((await serve("photography", name)).headers.get("content-type")).toBe("image/webp");
    expect((await serve("photography", other.src.split("/").pop())).status).toBe(401);
    // Another page's upload under the same file name stays private.
    expect((await serve("sample-field-notes", name)).status).toBe(401);
    roll.photos = undefined;
  });
});

describe("originals sent straight to the store (Vercel)", () => {
  const ORIGINAL = "originals/sample-field-notes/0b0e8c1e-4a5b-4c6d-8e9f-0a1b2c3d4e5f.png";
  const fromOriginal = (body: unknown) =>
    POST(new Request("http://localhost/api/edit/media", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }));
  const putOriginal = async (pathname: string, bytes: Buffer) => {
    const file = path.join(dir, "_originals", pathname.replace(/^originals\//, ""));
    await fs.mkdir(path.dirname(file), { recursive: true });
    await fs.writeFile(file, bytes);
  };

  it("takes only originals/<slug>/<uuid>.<image ext> under that same slug", () => {
    expect(isOriginalPath("sample-field-notes", ORIGINAL)).toBe(true);
    expect(isOriginalPath("other-study", ORIGINAL)).toBe(false);
    expect(isOriginalPath("sample-field-notes", "originals/sample-field-notes/../drafts/x.png")).toBe(false);
    expect(isOriginalPath("sample-field-notes", "originals/sample-field-notes/0b0e8c1e-4a5b-4c6d-8e9f-0a1b2c3d4e5f.svg")).toBe(false);
    expect(isOriginalPath("sample-field-notes", "drafts/sample-field-notes.json")).toBe(false);
  });

  it("optimizes a named original past the 8 MB form cap, and keeps the original", async () => {
    // A 3200 × 3200 noise PNG: well over 8 MB as sent, and kept whole (the edge is 3840).
    const noise = Buffer.from(Array.from({ length: 3200 * 3200 * 3 }, () => Math.floor(Math.random() * 256)));
    const big = await sharp(noise, { raw: { width: 3200, height: 3200, channels: 3 } }).png({ compressionLevel: 0 }).toBuffer();
    expect(big.length).toBeGreaterThan(MAX_UPLOAD_BYTES);
    await putOriginal(ORIGINAL, big);
    const response = await fromOriginal({ slug: "sample-field-notes", original: ORIGINAL });
    expect(response.status).toBe(200);
    const answer = await response.json();
    expect(answer).toEqual({ src: expect.stringMatching(/^\/media\/sample-field-notes\/[0-9a-f]{24}\.webp$/), width: 3200, height: 3200, original: ORIGINAL });
    expect(await stored()).toContain(`sample-field-notes/${answer.src.split("/").pop()}`);
    expect(await stored()).toContain("_originals/sample-field-notes/0b0e8c1e-4a5b-4c6d-8e9f-0a1b2c3d4e5f.png");
  }, 30_000);

  it("refuses another study's original, a made-up path, or one that never arrived", async () => {
    expect((await fromOriginal({ slug: "other-study", original: ORIGINAL })).status).toBe(400);
    expect((await fromOriginal({ slug: "sample-field-notes", original: "drafts/sample-field-notes.json" })).status).toBe(400);
    const missing = await fromOriginal({ slug: "sample-field-notes", original: ORIGINAL });
    expect(missing.status).toBe(404);
    expect(await missing.json()).toEqual({ error: "The upload didn't arrive. Try again." });
  });

  it("says which way uploads go, and hands out no upload URL without Blob", async () => {
    expect(await (await mode()).json()).toEqual({ mode: "direct" });
    const response = await presign(new Request("http://localhost/api/edit/media/upload", { method: "POST", body: "{}" }));
    expect(response.status).toBe(404);
  });

  it("refuses both signed out", async () => {
    cookie.value = undefined;
    expect((await mode()).status).toBe(401);
    expect((await presign(new Request("http://localhost/api/edit/media/upload", { method: "POST", body: "{}" }))).status).toBe(401);
    expect((await fromOriginal({ slug: "sample-field-notes", original: ORIGINAL })).status).toBe(401);
  });
});
