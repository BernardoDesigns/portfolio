import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { getPublicCaseStudy } from "../../content/repo";
import { toEditorData } from "../../puck/editor-data";
import { inPublishAll } from "../slugs";

const cookie = vi.hoisted(() => ({ value: undefined as string | undefined }));
vi.mock("next/cache", () => ({ io: async () => {}, cacheLife: () => {}, updateTag: () => {}, revalidateTag: () => {}, revalidatePath: () => {} }));
vi.mock("next/headers", () => ({
  cookies: async () => ({ get: () => (cookie.value ? { value: cookie.value } : undefined) }),
}));
const { saveDraft, publishAll, publishDraft } = await import("../actions");
const { saveHomeDraft } = await import("../home");
const { issueSession } = await import("../../auth/tokens");
const { getStores, serialize } = await import("../../stores");

// Bernardo, Jan 1, 2027: "if I have unpublished changes and navigate to the home page I should be able to publish all
// the changes from there as well instead of from individual pages". Its own studies, copied from a sample.
const sample = getPublicCaseStudy("sample-field-notes")!;
const [ONE, TWO] = ["test-all-one", "test-all-two"];
const data = toEditorData({ ...sample, slug: ONE });
const titled = (title: string) => ({ ...data, root: { props: { ...data.root.props, title } } });
let publishedDir = "";
const onSite = async (slug: string) => JSON.parse(await fs.readFile(path.join(publishedDir, `${slug}.json`), "utf8")).root.props.title as string;
const sha = async (slug: string) => (await getStores().published.read(slug))!.sha;
/** A draft of a study that is on the site, begun from the page as published. */
const draft = async (slug: string, title: string) => saveDraft(slug, titled(title), null, false, await sha(slug));

beforeEach(async () => {
  vi.stubEnv("EDIT_SESSION_SECRET", "k".repeat(32));
  vi.stubEnv("STORE", "fs");
  vi.stubEnv("VIMEO_OEMBED_FAKE", "1");
  vi.stubEnv("VERCEL_ENV", "");
  vi.stubEnv("E2E_PUBLISH_ALL_ONLY", "");
  const tmp = await fs.mkdtemp(path.join(os.tmpdir(), "publish-all-"));
  vi.stubEnv("STORE_FS_DRAFTS_DIR", path.join(tmp, "drafts"));
  vi.stubEnv("STORE_FS_MEDIA_DIR", path.join(tmp, "media"));
  vi.stubEnv("STORE_FS_LOCKED_DIR", path.join(tmp, "locked"));
  publishedDir = path.join(tmp, "published");
  // Only the tests' own: the two studies, and the samples the editor never publishes.
  await fs.mkdir(publishedDir, { recursive: true });
  for (const slug of [ONE, TWO]) await fs.writeFile(path.join(publishedDir, `${slug}.json`), serialize({ ...sample, slug }));
  await fs.writeFile(path.join(publishedDir, "sample-field-notes.json"), serialize(sample));
  vi.stubEnv("STORE_FS_PUBLISHED_DIR", publishedDir);
  vi.stubEnv("STORE_FS_PUBLIC_MEDIA_DIR", path.join(tmp, "public-media"));
  cookie.value = issueSession();
});

describe("publishAll: home's Publish sends every study with unpublished changes", () => {
  it("publishes each waiting study's stored draft, deletes those drafts, and returns a commit for each", async () => {
    await draft(ONE, "One, edited");
    await draft(TWO, "Two, edited");
    const result = await publishAll();
    expect(result).toEqual({ ok: true, home: false, went: expect.arrayContaining([{ slug: ONE, stays: false }, { slug: TWO, stays: false }]), skipped: [], commits: [expect.stringMatching(/^[0-9a-f]{40}$/), expect.stringMatching(/^[0-9a-f]{40}$/)] });
    expect(await onSite(ONE)).toBe("One, edited");
    expect(await onSite(TWO)).toBe("Two, edited");
    expect(await getStores().drafts.list()).toEqual([]);
  });

  it("sends home's own draft first, and the studies in the order home's draft gives the index", async () => {
    await draft(ONE, "One, edited");
    await draft(TWO, "Two, edited");
    expect(await saveHomeDraft({ sentence: "Calm, shipped.", order: [TWO, ONE, "sample-field-notes"] })).toMatchObject({ ok: true });
    const result = await publishAll();
    if (!result.ok) throw new Error(result.error);
    expect(result.home).toBe(true);
    expect(result.went.map((study) => study.slug)).toEqual([TWO, ONE]);
    expect(result.commits).toHaveLength(3);
    expect(await getStores().published.sentence()).toBe("Calm, shipped.");
    expect(await getStores().home.load()).toBeNull();
  });

  it("skips a study that fails its checks, says which and why, and still sends the other", async () => {
    await draft(ONE, "");
    await draft(TWO, "Two, edited");
    const before = await sha(ONE);
    const result = await publishAll();
    expect(result).toMatchObject({ ok: true, went: [{ slug: TWO, stays: false }], skipped: [{ slug: ONE, words: `"${ONE}" wasn't published: Title: the study needs a title. Open it to fix.` }] });
    expect(await sha(ONE)).toBe(before);
    expect(await getStores().drafts.load(ONE)).not.toBeNull();
    expect(await onSite(TWO)).toBe("Two, edited");
  });

  it("skips a study whose published page changed since its draft began, and never overwrites it", async () => {
    await draft(ONE, "Mine");
    // The page moves on under the draft: another publish of it.
    const other = (await saveDraft(ONE, titled("Theirs"), null, true, await sha(ONE))) as { etag: string };
    expect(await publishDraft(ONE, other.etag)).toMatchObject({ ok: true });
    await saveDraft(ONE, titled("Mine"), null, false, "0".repeat(40));
    const result = await publishAll();
    expect(result).toMatchObject({ ok: true, went: [], skipped: [{ slug: ONE, words: `"Mine" wasn't published: the published page changed since this draft began. Open it to fix.` }], commits: [] });
    expect(await onSite(ONE)).toBe("Theirs");
  });

  it("leaves a never-published draft, a study taken off the site and a sample alone", async () => {
    await saveDraft("never-published", titled("New one"), null);
    await saveDraft("sample-field-notes", titled("Sample, edited"), null, false, await sha("sample-field-notes"));
    await saveDraft(ONE, { ...titled("Off the site"), root: { props: { ...data.root.props, title: "Off the site", hidden: true, offSite: true } } }, null, false, await sha(ONE));
    const before = await sha(ONE);
    expect(await publishAll()).toEqual({ ok: true, home: false, went: [], skipped: [], commits: [] });
    expect(await sha(ONE)).toBe(before);
    expect((await getStores().drafts.list()).map((kept) => kept.slug).sort()).toEqual(["never-published", "sample-field-notes", ONE].sort());
    expect(await getStores().published.read("never-published")).toBeNull();
  });

  it("sends no study when home's own publish fails", async () => {
    await draft(ONE, "One, edited");
    // A lock pressed with no password set: home's publish refuses.
    expect(await saveHomeDraft({ locked: { [TWO]: true } })).toMatchObject({ ok: true });
    const result = await publishAll();
    expect(result).toMatchObject({ ok: false, error: expect.stringContaining("password") });
    expect(await onSite(ONE)).not.toBe("One, edited");
    expect(await getStores().drafts.load(ONE)).not.toBeNull();
  });

  it("sends nothing when home's draft can't be read: a lock may wait in it", async () => {
    await draft(ONE, "One, edited");
    await fs.writeFile(path.join(process.env.STORE_FS_DRAFTS_DIR!, "_home.json"), "{ not json");
    const result = await publishAll();
    expect(result).toMatchObject({ ok: false, error: expect.stringContaining("Home's draft couldn't be read") });
    expect(await onSite(ONE)).not.toBe("One, edited");
    expect(await getStores().drafts.load(ONE)).not.toBeNull();
  });

  it("refuses without a session, and on a preview deployment", async () => {
    await draft(ONE, "One, edited");
    vi.stubEnv("VERCEL_ENV", "preview");
    expect(await publishAll()).toMatchObject({ ok: false });
    cookie.value = undefined;
    await expect(publishAll()).rejects.toThrow("Unauthorized");
    expect(await getStores().drafts.load(ONE)).not.toBeNull();
  });

  it("a study's own Publish still sends that study alone, with home", async () => {
    const one = (await draft(ONE, "One, edited")) as { etag: string };
    await draft(TWO, "Two, edited");
    expect(await publishDraft(ONE, one.etag)).toMatchObject({ ok: true });
    expect(await onSite(ONE)).toBe("One, edited");
    expect(await onSite(TWO)).not.toBe("Two, edited");
    expect(await getStores().drafts.load(TWO)).not.toBeNull();
  });
});

describe("what Publish all may send", () => {
  it("is never a sample, and in the browser tests only the one prefix, which Vercel ignores", () => {
    expect(inPublishAll("humble-bundle", {})).toBe(true);
    expect(inPublishAll("sample-field-notes", {})).toBe(false);
    const tests = { E2E_PUBLISH_ALL_ONLY: "e2e-all-" };
    expect(inPublishAll("e2e-all-one", tests)).toBe(true);
    expect(inPublishAll("e2e-throwaway-edit", tests)).toBe(false);
    expect(inPublishAll("humble-bundle", { ...tests, VERCEL_ENV: "production" })).toBe(true);
    expect(inPublishAll("humble-bundle", { ...tests, VERCEL_ENV: "preview" })).toBe(true);
  });
});
