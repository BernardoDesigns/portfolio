import fs from "node:fs";
import path from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { draftSpace, getDraftStores, getLiveMedia } from "../index";

/**
 * The private store, in memory: pathname to bytes. Only what the draft and media stores call. The real store's
 * preconditions are the contract tests' job (STORE_CONTRACT=remote); this one is about which paths get touched.
 */
const store = vi.hoisted(() => new Map<string, Buffer>());
vi.mock("@vercel/blob", async (original) => ({
  ...(await original<typeof import("@vercel/blob")>()),
  put: async (pathname: string, body: string | Buffer) => {
    store.set(pathname, Buffer.from(body));
    return { pathname, etag: `"${store.get(pathname)!.length}"` };
  },
  get: async (pathname: string) => {
    const bytes = store.get(pathname);
    if (!bytes) return null;
    return { statusCode: 200, stream: new Response(new Uint8Array(bytes)).body, blob: { pathname, etag: `W/"${bytes.length}"` } };
  },
  del: async (pathnames: string | string[]) => {
    for (const pathname of [pathnames].flat()) store.delete(pathname);
  },
  list: async ({ prefix }: { prefix: string }) => ({
    blobs: [...store.keys()].filter((pathname) => pathname.startsWith(prefix)).map((pathname) => ({ pathname, etag: `"${store.get(pathname)!.length}"` })),
    hasMore: false,
  }),
}));

const ROOT = path.resolve(__dirname, "../../..");
const draft = (slug: string, title: string) => {
  const doc = JSON.parse(fs.readFileSync(path.join(ROOT, "e2e/fixtures/drafts/sample-draft.json"), "utf8"));
  return { ...doc, slug, root: { ...doc.root, props: { ...doc.root.props, title } } };
};
const live = () => getDraftStores({ VERCEL_ENV: "production", BLOB_STORE_ID: "s" });
const preview = () => getDraftStores({ VERCEL_ENV: "preview", BLOB_STORE_ID: "s" });
const IMAGE = `${"a".repeat(24)}.webp`;
const ORIGINAL = "originals/field-notes/0b0e8c1e-4a5b-4c6d-8e9f-0a1b2c3d4e5f.png";

describe("a preview's drafts are its own", () => {
  beforeEach(() => store.clear());

  it("gives previews one folder, and the live site and a hand-set remote store the root", () => {
    expect(draftSpace({ VERCEL_ENV: "preview" })).toBe("preview/");
    expect(draftSpace({ VERCEL_ENV: "production" })).toBe("");
    expect(draftSpace({ STORE: "remote" })).toBe("");
  });

  it("saves, lists and deletes a preview's draft without touching the live site's draft of the same study", async () => {
    await live().drafts.save("field-notes", draft("field-notes", "From the live site"));
    const before = store.get("drafts/field-notes.json")!.toString();

    expect(await preview().drafts.load("field-notes")).toBeNull();
    await preview().drafts.save("field-notes", draft("field-notes", "From a preview"));
    await preview().drafts.save("only-here", draft("only-here", "A preview's new study"));
    expect(store.get("drafts/field-notes.json")!.toString()).toBe(before);
    expect((await live().drafts.load("field-notes"))?.doc.root.props.title).toBe("From the live site");
    expect((await preview().drafts.load("field-notes"))?.doc.root.props.title).toBe("From a preview");
    expect((await live().drafts.list()).map((d) => d.slug)).toEqual(["field-notes"]);
    expect((await preview().drafts.list()).map((d) => d.slug)).toEqual(["field-notes", "only-here"]);

    await preview().drafts.delete("field-notes");
    expect(await preview().drafts.load("field-notes")).toBeNull();
    expect(store.get("drafts/field-notes.json")!.toString()).toBe(before);
  });

  it("lets a preview read the live site's media and write none of it; the live site has no second folder to read", async () => {
    const bytes = Buffer.from("a photograph");
    await live().media.put("photography", "0123456789abcdef01234567.webp", bytes);
    expect(await preview().media.get("photography", "0123456789abcdef01234567.webp")).toBeNull();
    const read = getLiveMedia({ VERCEL_ENV: "preview", BLOB_STORE_ID: "s" })!;
    expect((await read.get("photography", "0123456789abcdef01234567.webp"))?.equals(bytes)).toBe(true);
    expect(Object.keys(read)).toEqual(["get"]);
    expect(getLiveMedia({ VERCEL_ENV: "production", BLOB_STORE_ID: "s" })).toBeNull();
    expect(getLiveMedia({})).toBeNull();
  });

  it("keeps the home and photography drafts apart too", async () => {
    await live().home.save({ sentence: "From the live site." });
    await live().photography.save({ sentence: "Live photographs." });
    const before = new Map(store);

    expect(await preview().home.load()).toBeNull();
    expect(await preview().photography.load()).toBeNull();
    await preview().home.save({ sentence: "From a preview." });
    await preview().photography.save({ sentence: "Preview photographs." });
    await preview().home.delete();
    await preview().photography.delete();
    expect(store).toEqual(before);
    expect((await live().home.load())?.sentence).toBe("From the live site.");
  });

  it("keeps a preview's draft images apart, and a preview never deletes an original", async () => {
    await live().media.put("field-notes", IMAGE, Buffer.from("live"));
    store.set(ORIGINAL, Buffer.from("original"));

    expect(await preview().media.get("field-notes", IMAGE)).toBeNull();
    await preview().media.put("field-notes", IMAGE, Buffer.from("preview"));
    expect((await live().media.get("field-notes", IMAGE))?.toString()).toBe("live");
    // The browser names an original's path itself, so a preview finds it where it was sent.
    expect((await preview().media.original(ORIGINAL))?.toString()).toBe("original");

    await preview().media.clear("field-notes");
    expect([...store.keys()].sort()).toEqual([`media/field-notes/${IMAGE}`, ORIGINAL].sort());

    // The live site still clears both, as before, and leaves a preview's images alone.
    await preview().media.put("field-notes", IMAGE, Buffer.from("preview"));
    await live().media.clear("field-notes");
    expect([...store.keys()]).toEqual([`preview/media/field-notes/${IMAGE}`]);
  });
});
