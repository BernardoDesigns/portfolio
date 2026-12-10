import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { getPublicCaseStudy } from "../../content/repo";
import { toEditorData } from "../../puck/editor-data";

const cookie = vi.hoisted(() => ({ value: undefined as string | undefined }));
vi.mock("next/cache", () => ({ io: async () => {}, cacheLife: () => {} }));
vi.mock("next/headers", () => ({
  cookies: async () => ({ get: () => (cookie.value ? { value: cookie.value } : undefined) }),
}));
const { saveDraft, discardDraft, checkPublish } = await import("../actions");
const { issueSession } = await import("../../auth/tokens");
const { getStores } = await import("../../stores");

const study = getPublicCaseStudy("sample-field-notes")!;
const data = toEditorData(study);
const slug = study.slug;

beforeEach(async () => {
  vi.stubEnv("EDIT_SESSION_SECRET", "k".repeat(32));
  vi.stubEnv("STORE", "fs");
  vi.stubEnv("STORE_FS_DRAFTS_DIR", await fs.mkdtemp(path.join(os.tmpdir(), "edit-actions-")));
  cookie.value = issueSession();
});

describe("saveDraft", () => {
  it("refuses without a session", async () => {
    cookie.value = undefined;
    await expect(saveDraft(slug, data, null)).rejects.toThrow("Unauthorized");
    expect(await getStores().drafts.list()).toEqual([]);
  });

  it("saves the first draft, storing rich text as Tiptap JSON again", async () => {
    const result = await saveDraft(slug, data, null);
    expect(result).toMatchObject({ ok: true });
    const stored = (await getStores().drafts.load(slug))!.doc;
    expect(stored.root.props.summary).toEqual(study.root.props.summary);
    expect(stored.content).toEqual(study.content);
  });

  it("saves on with the etag it got back, and stops on a stale one", async () => {
    const first = await saveDraft(slug, data, null);
    if (!first.ok) throw new Error("first save failed");
    const edited = { ...data, root: { props: { ...data.root.props, title: "Second" } } };
    const second = await saveDraft(slug, edited, first.etag);
    expect(second).toMatchObject({ ok: true });

    // Another tab still holds the first etag: no overwrite.
    expect(await saveDraft(slug, { ...data, root: { props: { ...data.root.props, title: "Stale" } } }, first.etag)).toEqual({ ok: false, conflict: true });
    expect((await getStores().drafts.load(slug))!.doc.root.props.title).toBe("Second");
  });

  it("a first save conflicts when a draft appeared since load, and force (keep mine) overwrites it", async () => {
    await saveDraft(slug, data, null);
    const mine = { ...data, root: { props: { ...data.root.props, title: "Mine" } } };
    expect(await saveDraft(slug, mine, null)).toEqual({ ok: false, conflict: true });
    expect(await saveDraft(slug, mine, null, true)).toMatchObject({ ok: true });
    expect((await getStores().drafts.load(slug))!.doc.root.props.title).toBe("Mine");
  });

  it("returns the schema's words when the data can't be a draft", async () => {
    const result = await saveDraft(slug, { ...data, content: [{ type: "Nope", props: { id: "x" } }] }, null);
    expect(result).toMatchObject({ ok: false, error: expect.stringContaining("content[0]") });
  });

  it("takes rich text only as HTML: a JSON doc sent straight to the action is refused", async () => {
    const result = await saveDraft(slug, { ...data, root: { props: { ...data.root.props, summary: study.root.props.summary } } }, null);
    expect(result).toMatchObject({ ok: false, error: expect.stringContaining("summary") });
    expect(await getStores().drafts.list()).toEqual([]);
  });

  it("refuses a bad slug without touching the store", async () => {
    expect(await saveDraft("../etc", data, null)).toMatchObject({ ok: false, error: expect.any(String) });
    expect(await getStores().drafts.list()).toEqual([]);
  });

  it("keeps the baseSha it's given with the draft, and stores none for a study never published", async () => {
    const sha = (await getStores().published.read(slug))!.sha;
    await saveDraft(slug, data, null, false, sha);
    expect((await getStores().drafts.load(slug))!.doc.baseSha).toBe(sha);
    await saveDraft("never-published", data, null);
    expect((await getStores().drafts.load("never-published"))!.doc).not.toHaveProperty("baseSha");
  });

  it("refuses a baseSha that isn't a git sha", async () => {
    expect(await saveDraft(slug, data, null, false, "main")).toMatchObject({ ok: false, error: expect.stringContaining("baseSha") });
  });
});

describe("checkPublish", () => {
  beforeEach(() => {
    vi.stubEnv("VIMEO_OEMBED_FAKE", "1");
    vi.stubEnv("VERCEL_ENV", "");
  });

  it("passes the stored draft when every check does", async () => {
    const saved = (await saveDraft(slug, data, null)) as { etag: string };
    expect(await checkPublish(slug, saved.etag)).toEqual({ ok: true });
  });

  it("lists what fails, naming the block", async () => {
    const saved = (await saveDraft(slug, { ...data, root: { props: { ...data.root.props, title: "" } } }, null)) as { etag: string };
    expect(await checkPublish(slug, saved.etag)).toEqual({ ok: false, problems: ["root.props.title is required"] });
  });

  it("is a conflict when the stored draft isn't the one this tab saved, or there is none", async () => {
    const first = (await saveDraft(slug, data, null)) as { etag: string };
    await saveDraft(slug, { ...data, root: { props: { ...data.root.props, title: "Other tab" } } }, first.etag);
    expect(await checkPublish(slug, first.etag)).toEqual({ ok: false, conflict: true });
    expect(await checkPublish("never-published", null)).toEqual({ ok: false, conflict: true });
  });

  it("says a stored draft that can't be read can't be published, rather than failing", async () => {
    await fs.writeFile(path.join(process.env.STORE_FS_DRAFTS_DIR!, `${slug}.json`), "{ not json");
    expect(await checkPublish(slug, null)).toEqual({ ok: false, problems: [expect.stringContaining("can't be read")] });
  });

  it("refuses without a session", async () => {
    cookie.value = undefined;
    await expect(checkPublish(slug, null)).rejects.toThrow("Unauthorized");
  });
});

describe("discardDraft", () => {
  it("deletes the draft and sends the editor back to the published page", async () => {
    const saved = await saveDraft(slug, data, null);
    expect(await discardDraft(slug, (saved as { etag: string }).etag)).toEqual({ ok: true, to: `/edit/work/${slug}` });
    expect(await getStores().drafts.load(slug)).toBeNull();
  });

  it("sends the editor to the list for a study that was never published", async () => {
    await saveDraft("never-published", { ...data }, null);
    expect(await discardDraft("never-published", null)).toEqual({ ok: true, to: "/edit" });
    expect(await getStores().drafts.load("never-published")).toBeNull();
  });

  it("doesn't delete a newer draft another tab saved", async () => {
    const first = (await saveDraft(slug, data, null)) as { etag: string };
    const other = { ...data, root: { props: { ...data.root.props, title: "Other tab" } } };
    await saveDraft(slug, other, first.etag);
    expect(await discardDraft(slug, first.etag)).toEqual({ ok: false, conflict: true });
    expect((await getStores().drafts.load(slug))!.doc.root.props.title).toBe("Other tab");
  });

  it("refuses without a session", async () => {
    await saveDraft(slug, data, null);
    cookie.value = undefined;
    await expect(discardDraft(slug, null)).rejects.toThrow("Unauthorized");
    expect(await getStores().drafts.load(slug)).not.toBeNull();
  });
});
