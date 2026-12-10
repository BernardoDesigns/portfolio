import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { getPublicCaseStudy } from "../../content/repo";
import { toEditorData } from "../../puck/editor-data";

const cookie = vi.hoisted(() => ({ value: undefined as string | undefined }));
vi.mock("next/cache", () => ({ io: async () => {} }));
vi.mock("next/headers", () => ({
  cookies: async () => ({ get: () => (cookie.value ? { value: cookie.value } : undefined) }),
}));
vi.mock("next/navigation", () => ({
  redirect: (to: string) => {
    throw new Error(`redirect ${to}`);
  },
}));
const { saveDraft, discardDraft } = await import("../actions");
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

  it("refuses a bad slug without touching the store", async () => {
    expect(await saveDraft("../etc", data, null)).toMatchObject({ ok: false, error: expect.any(String) });
    expect(await getStores().drafts.list()).toEqual([]);
  });
});

describe("discardDraft", () => {
  it("deletes the draft and reopens the published page", async () => {
    await saveDraft(slug, data, null);
    await expect(discardDraft(slug)).rejects.toThrow(`redirect /edit/work/${slug}`);
    expect(await getStores().drafts.load(slug)).toBeNull();
  });

  it("goes back to the list for a study that was never published", async () => {
    await saveDraft("never-published", { ...data }, null);
    await expect(discardDraft("never-published")).rejects.toThrow("redirect /edit");
    expect(await getStores().drafts.load("never-published")).toBeNull();
  });

  it("refuses without a session", async () => {
    await saveDraft(slug, data, null);
    cookie.value = undefined;
    await expect(discardDraft(slug)).rejects.toThrow("Unauthorized");
    expect(await getStores().drafts.load(slug)).not.toBeNull();
  });
});
