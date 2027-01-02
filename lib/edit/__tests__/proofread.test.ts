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
const { keepWords, proofreadDraft } = await import("../proofread");
const { issueSession } = await import("../../auth/tokens");
const { getStores } = await import("../../stores");

// The read before a Publish, on the server (docs/specs/proofread-at-publish.md). Its own study, copied from a sample.
// The local store's reader answers from a file beside the drafts, so nothing here leaves the machine.

const HEADING = "sh-problem:title";
const slip = (over: Record<string, unknown> = {}) => ({ field: HEADING, before: "booking", after: "scheduling", word: "booking", doubt: false, ...over });
let drafts: string;
let locked: string;
const says = (slug: string, said: unknown) => fs.writeFile(path.join(drafts, `_proofread.${slug}.json`), JSON.stringify(said));

/** A draft of the study as this tab saved it. */
async function draft(slug: string, change: (doc: ReturnType<typeof structuredClone<NonNullable<ReturnType<typeof getPublicCaseStudy>>>>) => void = () => {}) {
  const doc = structuredClone(getPublicCaseStudy("sample-clinic-scheduling")!);
  doc.slug = slug;
  change(doc);
  return (await getStores().drafts.save(slug, { ...doc, updatedAt: new Date().toISOString() })).etag;
}

beforeEach(async () => {
  vi.unstubAllEnvs();
  vi.stubEnv("EDIT_SESSION_SECRET", "k".repeat(32));
  vi.stubEnv("STORE", "fs");
  const tmp = await fs.mkdtemp(path.join(os.tmpdir(), "edit-proofread-"));
  drafts = path.join(tmp, "drafts");
  await fs.mkdir(drafts, { recursive: true });
  vi.stubEnv("STORE_FS_DRAFTS_DIR", drafts);
  vi.stubEnv("STORE_FS_MEDIA_DIR", path.join(tmp, "media"));
  vi.stubEnv("STORE_FS_PUBLISHED_DIR", path.join(tmp, "published"));
  vi.stubEnv("STORE_FS_PUBLIC_MEDIA_DIR", path.join(tmp, "public-media"));
  locked = path.join(tmp, "locked");
  vi.stubEnv("STORE_FS_LOCKED_DIR", locked);
  await fs.cp(path.join(import.meta.dirname, "../../../content/case-studies"), path.join(tmp, "published"), { recursive: true });
  cookie.value = issueSession();
});

describe("proofreadDraft", () => {
  it("needs a session", async () => {
    const etag = await draft("one");
    cookie.value = undefined;
    await expect(proofreadDraft("one", etag)).rejects.toThrow("Unauthorized");
  });

  it("answers with the slips the reader found, each checked and named by its place, and changes nothing", async () => {
    const etag = await draft("one");
    await says("one", { slips: [slip(), slip({ field: "title", before: "Rethinking", after: "Re-thinking", word: "Rethinking", doubt: true }), slip({ before: "not in the text", after: "x" }), slip({ field: "client", before: "Sample", after: "Simple" })] });
    const before = await fs.readFile(path.join(drafts, "one.json"), "utf8");
    expect(await proofreadDraft("one", etag)).toEqual({
      ok: true,
      slips: [
        { id: "slip-1", field: HEADING, where: "Heading, block 1", before: "booking", after: "scheduling", word: "booking", doubt: false },
        { id: "slip-2", field: "title", where: "Title", before: "Rethinking", after: "Re-thinking", word: "Rethinking", doubt: true },
      ],
    });
    expect(await fs.readFile(path.join(drafts, "one.json"), "utf8")).toBe(before);
    expect((await getStores().drafts.load("one"))!.etag).toBe(etag);
  });

  it("finds nothing when the reader finds nothing", async () => {
    const etag = await draft("one");
    expect(await proofreadDraft("one", etag)).toEqual({ ok: true, slips: [] });
  });

  it("has nothing to show for a draft that isn't this tab's, a slug that is none, a sample, or a study with no draft: Publish goes on and says what it says today", async () => {
    const etag = await draft("one");
    await says("one", { slips: [slip()] });
    await says("sample-clinic-scheduling", { slips: [slip()] });
    const none = { ok: true, slips: [] };
    expect(await proofreadDraft("one", "another-etag")).toEqual(none);
    expect(await proofreadDraft("one", null)).toEqual(none);
    expect(await proofreadDraft("../one", etag)).toEqual(none);
    expect(await proofreadDraft("never-drafted", etag)).toEqual(none);
    const sample = await draft("sample-clinic-scheduling");
    expect(await proofreadDraft("sample-clinic-scheduling", sample)).toEqual(none);
  });

  it("reads nothing on a preview, which can't publish", async () => {
    const etag = await draft("one");
    await says("one", { slips: [slip()] });
    vi.stubEnv("VERCEL_ENV", "preview");
    expect(await proofreadDraft("one", etag)).toEqual({ ok: true, slips: [] });
  });

  it("leaves a study that can't publish yet to the publish, which says why", async () => {
    const etag = await draft("one", (doc) => {
      doc.root.props.title = "";
    });
    await says("one", { slips: [slip()] });
    expect(await proofreadDraft("one", etag)).toEqual({ ok: true, slips: [] });
  });

  it("never sends out a study whose lock is pressed on home: it publishes unread, and says so", async () => {
    const etag = await draft("one");
    await says("one", { slips: [slip()] });
    await getStores().home.save({ locked: { one: true } });
    expect(await proofreadDraft("one", etag)).toEqual({ ok: false, why: "failed" });
    // Another study's lock is not this one's.
    await getStores().home.save({ locked: { two: true, one: false } });
    expect(await proofreadDraft("one", etag)).toMatchObject({ ok: true, slips: [{ id: "slip-1" }] });
  });

  it("never sends out a study that is behind the password already", async () => {
    const etag = await draft("one");
    await says("one", { slips: [slip()] });
    await fs.mkdir(locked, { recursive: true });
    await fs.writeFile(path.join(locked, "one.json"), "{}");
    expect(await proofreadDraft("one", etag)).toEqual({ ok: false, why: "failed" });
  });

  it("sends nothing out when home's draft can't be read: a lock may be pressed in it", async () => {
    const etag = await draft("one");
    await says("one", { slips: [slip()] });
    await fs.writeFile(path.join(drafts, "_home.json"), "{ not json");
    const home = await getStores().home.load().then(() => "read", () => "unreadable");
    // (Only if the store's own file is the one written: otherwise this test proves nothing.)
    expect(home).toBe("unreadable");
    expect(await proofreadDraft("one", etag)).toEqual({ ok: false, why: "failed" });
  });

  it("shows no row whose fix would move where bold starts or ends, and numbers the rest in order", async () => {
    const etag = await draft("one");
    // "double bookings" is bold in the sample. The first fix changes words on both sides of that seam; the second only
    // a plain word before it; the third is struck with a bold word beside it, but only its own plain letters change.
    await says("one", {
      slips: [
        slip({ field: "rt-problem:doc", before: "list, so double", after: "list so single", word: "double" }),
        slip({ field: "rt-problem:doc", before: "three calendars", after: "three calenders", word: "calendars" }),
        slip({ field: "rt-problem:doc", before: "bookings were", after: "bookings was", word: "were" }),
      ],
    });
    const read = await proofreadDraft("one", etag);
    expect(read).toMatchObject({ ok: true, slips: [{ id: "slip-1", before: "three calendars" }, { id: "slip-2", before: "bookings were" }] });
    expect(read.ok && read.slips).toHaveLength(2);
  });

  it("is no read when the draft can't be loaded: the publish says the words weren't checked, and nothing is remembered as read", async () => {
    const etag = await draft("one");
    await says("one", { slips: [slip()] });
    await fs.writeFile(path.join(drafts, "one.json"), "{ not json");
    const loaded = await getStores().drafts.load("one").then(() => "read", () => "threw");
    expect(loaded).toBe("threw");
    expect(await proofreadDraft("one", etag)).toEqual({ ok: false, why: "failed" });
  });

  it("says the words weren't checked where there is no reader, before any other work", async () => {
    const etag = await draft("one");
    vi.stubEnv("STORE", "remote");
    vi.stubEnv("VERCEL_ENV", "production");
    vi.stubEnv("ANTHROPIC_API_KEY", "");
    expect(await proofreadDraft("one", etag)).toEqual({ ok: false, why: "failed" });
  });

  it("says the words weren't checked when the reader has no answer, and logs its kind only", async () => {
    const etag = await draft("one");
    await says("one", { fail: true });
    const logged = vi.spyOn(console, "error").mockImplementation(() => {});
    expect(await proofreadDraft("one", etag)).toEqual({ ok: false, why: "failed" });
    expect(logged.mock.calls).toEqual([["proofread one: no answer (Error)"]]);
    logged.mockRestore();
  });

  it("says too long past 12,000 words, and asks the reader nothing", async () => {
    const etag = await draft("one", (doc) => {
      const text = doc.content.find((block) => block.type === "RichText")!;
      (text.props as { doc: unknown }).doc = { type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "word ".repeat(12_001).trim() }] }] };
    });
    await says("one", { fail: true });
    expect(await proofreadDraft("one", etag)).toEqual({ ok: false, why: "long" });
  });

  it("never raises a word he kept, on any study", async () => {
    const etag = await draft("one");
    await says("one", { slips: [slip(), slip({ field: "title", before: "Rethinking", after: "Re-thinking", word: "Rethinking" })] });
    await keepWords(["BOOKING"]);
    expect(await proofreadDraft("one", etag)).toMatchObject({ ok: true, slips: [{ id: "slip-1", word: "Rethinking" }] });
    const other = await draft("two");
    await says("two", { slips: [slip()] });
    expect(await proofreadDraft("two", other)).toEqual({ ok: true, slips: [] });
  });
});

describe("keepWords", () => {
  it("needs a session", async () => {
    cookie.value = undefined;
    await expect(keepWords(["vibe-coded"])).rejects.toThrow("Unauthorized");
    expect(await getStores().kept.load()).toEqual([]);
  });

  it("adds to what is kept, each word once whatever its capitals, and only words", async () => {
    await keepWords(["vibe-coded", " MedTech ", "", "x".repeat(81), 4 as never]);
    expect(await getStores().kept.load()).toEqual(["vibe-coded", "MedTech"]);
    await keepWords(["medtech", "Cicero"]);
    expect(await getStores().kept.load()).toEqual(["vibe-coded", "medtech", "Cicero"]);
    await keepWords([]);
    await keepWords("vibe" as never);
    expect(await getStores().kept.load()).toEqual(["vibe-coded", "medtech", "Cicero"]);
    // The kept words' file is no case study: the drafts' list skips it.
    expect(await getStores().drafts.list()).toEqual([]);
  });

  it("keeps nothing from a preview", async () => {
    vi.stubEnv("VERCEL_ENV", "preview");
    await keepWords(["vibe-coded"]);
    vi.stubEnv("VERCEL_ENV", "");
    expect(await getStores().kept.load()).toEqual([]);
  });
});
