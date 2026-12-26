import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { getPublicCaseStudy } from "../../content/repo";

const cookie = vi.hoisted(() => ({ value: undefined as string | undefined }));
vi.mock("next/cache", () => ({ io: async () => {}, cacheLife: () => {} }));
vi.mock("next/headers", () => ({
  cookies: async () => ({ get: () => (cookie.value ? { value: cookie.value } : undefined) }),
}));
const { removeLabel, shelveLabel } = await import("../labels");
const { issueSession } = await import("../../auth/tokens");
const { getStores, serialize } = await import("../../stores");

// Its own studies, copied from a sample: the editor never writes over sample-*.json.
const study = (slug: string, labels?: string[]) => {
  const doc = structuredClone(getPublicCaseStudy("sample-field-notes")!);
  doc.slug = slug;
  if (labels) doc.root.props.labels = labels;
  else delete doc.root.props.labels;
  return doc;
};
let dir: string;
const file = (slug: string) => path.join(dir, `${slug}.json`);
const onSite = async (slug: string) => (JSON.parse(await fs.readFile(file(slug), "utf8")) as { root: { props: { labels?: string[] } } }).root.props.labels;

beforeEach(async () => {
  vi.stubEnv("EDIT_SESSION_SECRET", "k".repeat(32));
  vi.stubEnv("STORE", "fs");
  const tmp = await fs.mkdtemp(path.join(os.tmpdir(), "edit-labels-"));
  dir = path.join(tmp, "published");
  vi.stubEnv("STORE_FS_DRAFTS_DIR", path.join(tmp, "drafts"));
  vi.stubEnv("STORE_FS_MEDIA_DIR", path.join(tmp, "media"));
  vi.stubEnv("STORE_FS_PUBLISHED_DIR", dir);
  vi.stubEnv("STORE_FS_PUBLIC_MEDIA_DIR", path.join(tmp, "public-media"));
  vi.stubEnv("STORE_FS_LOCKED_DIR", path.join(tmp, "locked"));
  await fs.cp(path.join(import.meta.dirname, "../../../content/case-studies"), dir, { recursive: true });
  await fs.writeFile(file("one"), serialize(study("one", ["Pre LLM", "Leadership"])));
  await fs.writeFile(file("two"), serialize(study("two", ["pre llm"])));
  await fs.writeFile(file("three"), serialize(study("three", ["Leadership"])));
  await fs.writeFile(file("open"), serialize(study("open", ["Pre LLM"])));
  cookie.value = issueSession();
});

describe("removeLabel", () => {
  it("needs a session, and a label", async () => {
    expect(await removeLabel("  ")).toEqual({ ok: false, error: "That isn't a label." });
    cookie.value = undefined;
    await expect(removeLabel("Pre LLM")).rejects.toThrow("Unauthorized");
    expect(await onSite("one")).toEqual(["Pre LLM", "Leadership"]);
  });

  it("takes the label off every other published study in one commit, whatever its letter case, and leaves the rest of each file as it was", async () => {
    const before = await fs.readFile(file("one"), "utf8");
    const three = await fs.readFile(file("three"), "utf8");
    const result = await removeLabel("Pre LLM", "open");
    expect(result).toMatchObject({ ok: true, commit: expect.any(String) });
    expect(result.ok && [...result.changed].sort()).toEqual(["one", "two"]);
    expect(await onSite("one")).toEqual(["Leadership"]);
    // Its last label gone, the field is left out.
    expect(await onSite("two")).toBeUndefined();
    expect(await fs.readFile(file("three"), "utf8")).toBe(three);
    expect(JSON.parse(await fs.readFile(file("one"), "utf8"))).toEqual({ ...JSON.parse(before), root: { props: { ...JSON.parse(before).root.props, labels: ["Leadership"] } } });
    // The study the editor has open takes it off on the page, and its own Publish carries that.
    expect(await onSite("open")).toEqual(["Pre LLM"]);
    expect(await getStores().drafts.list()).toEqual([]);
  });

  it("takes it off a waiting draft too, and moves that draft on to the file as it now is, so its Publish finds no surprise", async () => {
    const { drafts, published } = getStores();
    const was = (await published.read("one"))!;
    await drafts.save("one", { ...study("one", ["Pre LLM", "Leadership"]), updatedAt: new Date().toISOString(), baseSha: was.sha });
    // A study never published, in draft only.
    await drafts.save("draft-only", { ...study("draft-only", ["Pre LLM"]), updatedAt: new Date().toISOString() });
    const result = await removeLabel("Pre LLM", "open");
    expect(result.ok && [...result.changed].sort()).toEqual(["draft-only", "one", "two"]);
    const now = (await published.read("one"))!;
    expect(now.sha).not.toBe(was.sha);
    const draft = (await drafts.load("one"))!.doc;
    expect(draft.root.props.labels).toEqual(["Leadership"]);
    expect(draft.baseSha).toBe(now.sha);
    expect((await drafts.load("draft-only"))!.doc.root.props.labels).toBeUndefined();
  });

  it("with no other study carrying it, commits nothing", async () => {
    expect(await removeLabel("Nobody has this", "open")).toEqual({ ok: true, changed: [], commit: null });
  });

  it("leaves the samples the tests read as they are", async () => {
    const sample = await fs.readFile(file("sample-field-notes"), "utf8");
    await fs.writeFile(file("sample-field-notes"), serialize(study("sample-field-notes", ["Pre LLM"])));
    const labelled = await fs.readFile(file("sample-field-notes"), "utf8");
    expect(labelled).not.toBe(sample);
    await removeLabel("Pre LLM", "open");
    expect(await fs.readFile(file("sample-field-notes"), "utf8")).toBe(labelled);
  });

  it("takes it off the shelf too, so no picker offers it again", async () => {
    await shelveLabel("Pre LLM");
    await shelveLabel("Post LLM");
    await removeLabel("pre llm", "open");
    expect(await getStores().labels.load()).toEqual(["Post LLM"]);
  });
});

describe("shelveLabel", () => {
  it("keeps a new label for every picker, ticked on no study, with no commit and no draft", async () => {
    const before = await fs.readdir(dir);
    expect(await getStores().labels.load()).toEqual([]);
    expect(await shelveLabel("  Post   LLM ")).toEqual({ ok: true, label: "Post LLM" });
    // One already kept answers in the spelling it has.
    expect(await shelveLabel("post llm")).toEqual({ ok: true, label: "Post LLM" });
    expect(await getStores().labels.load()).toEqual(["Post LLM"]);
    expect(await fs.readdir(dir)).toEqual(before);
    // The shelf's file is no case study: the drafts' list skips it.
    expect(await getStores().drafts.list()).toEqual([]);
  });

  it("refuses an empty one, one too long, and needs a session", async () => {
    expect(await shelveLabel(" ")).toEqual({ ok: false, error: "That isn't a label." });
    expect(await shelveLabel("x".repeat(33))).toMatchObject({ ok: false, error: expect.stringContaining("32 characters at most") });
    cookie.value = undefined;
    await expect(shelveLabel("Post LLM")).rejects.toThrow("Unauthorized");
  });
});
