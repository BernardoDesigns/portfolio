import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fsDraftStore, fsPublishedStore } from "../../stores/fs";

const root = path.resolve(import.meta.dirname, "../../..");
const fixture = JSON.parse(await fs.readFile(path.join(root, "e2e/fixtures/drafts/sample-draft.json"), "utf8"));
const published = JSON.parse(await fs.readFile(path.join(root, "content/case-studies/sample-field-notes.json"), "utf8"));

const cookie = vi.hoisted(() => ({ value: undefined as string | undefined }));
vi.mock("next/cache", () => ({ io: async () => {} }));
vi.mock("next/headers", () => ({
  cookies: async () => ({ get: () => (cookie.value ? { value: cookie.value } : undefined) }),
}));
// The real ones throw a framework error the router catches; these throw something a test can read.
vi.mock("next/navigation", () => ({
  redirect: (to: string) => {
    throw new Error(`redirect ${to}`);
  },
  notFound: () => {
    throw new Error("404");
  },
}));
const { listForEditing, loadForEditing } = await import("../load");
const { issueSession } = await import("../../auth/tokens");

let stores: Parameters<typeof loadForEditing>[1];

beforeEach(async () => {
  vi.stubEnv("EDIT_SESSION_SECRET", "k".repeat(32));
  cookie.value = issueSession();
  const drafts = await fs.mkdtemp(path.join(os.tmpdir(), "edit-load-"));
  stores = { drafts: fsDraftStore(drafts), published: fsPublishedStore(path.join(root, "content/case-studies")) };
});

describe("loadForEditing", () => {
  it("opens the published page when there's no draft", async () => {
    const { doc, source } = await loadForEditing("sample-field-notes", stores);
    expect(source).toBe("published");
    expect((await loadForEditing("sample-field-notes", stores)).unreadableDraft).toBe(false);
    expect(doc.root.props.title).toBe(published.root.props.title);
  });

  it("opens the draft over the published page", async () => {
    const draft = { ...published, root: { props: { ...published.root.props, title: "Draft title" } } };
    await stores!.drafts.save("sample-field-notes", draft);
    const { doc, source } = await loadForEditing("sample-field-notes", stores);
    expect(source).toBe("draft");
    expect(doc.root.props.title).toBe("Draft title");
  });

  it("opens a draft that was never published", async () => {
    await stores!.drafts.save("sample-draft", fixture);
    expect((await loadForEditing("sample-draft", stores)).source).toBe("draft");
  });

  it("hands over the baseSha: the published file's from the page, the draft's own from a draft, null when it has none", async () => {
    const sha = (await stores!.published.read("sample-field-notes"))!.sha;
    expect((await loadForEditing("sample-field-notes", stores)).baseSha).toBe(sha);
    await stores!.drafts.save("sample-field-notes", { ...published, baseSha: "b".repeat(40) });
    expect((await loadForEditing("sample-field-notes", stores)).baseSha).toBe("b".repeat(40));
    await stores!.drafts.save("sample-draft", fixture);
    expect((await loadForEditing("sample-draft", stores)).baseSha).toBeNull();
  });

  it.each(["no-such-study", "../content/case-studies/sample-field-notes", "Bad Slug"])("404s on %s", async (slug) => {
    await expect(loadForEditing(slug, stores)).rejects.toThrow("404");
  });

  it.each([undefined, "1999999999.forged"])("sends a signed-out visitor (%s) to sign-in before reading anything", async (value) => {
    cookie.value = value;
    const reads = [vi.spyOn(stores!.drafts, "load"), vi.spyOn(stores!.published, "read")];
    await expect(loadForEditing("sample-field-notes", stores)).rejects.toThrow("redirect /edit/sign-in");
    for (const read of reads) expect(read).not.toHaveBeenCalled();
  });

  it("falls back to the published page, and says so, when the draft won't parse", async () => {
    const dir = await fs.mkdtemp(path.join(os.tmpdir(), "edit-broken-"));
    await fs.writeFile(path.join(dir, "sample-field-notes.json"), "{ not json");
    const broken = { ...stores!, drafts: fsDraftStore(dir) };
    expect(await loadForEditing("sample-field-notes", broken)).toMatchObject({ source: "published", unreadableDraft: true });
  });

  it("throws, rather than 404s, on an unreadable draft with nothing published", async () => {
    const dir = await fs.mkdtemp(path.join(os.tmpdir(), "edit-broken-"));
    await fs.writeFile(path.join(dir, "only-draft.json"), JSON.stringify({ ...fixture, slug: "someone-else" }));
    await expect(loadForEditing("only-draft", { ...stores!, drafts: fsDraftStore(dir) })).rejects.toThrow(/slug/);
  });
});

describe("listForEditing", () => {
  it("lists each study once, with the title, year, hidden and labels it opens with, and where it stands", async () => {
    await stores!.drafts.save("sample-draft", fixture);
    const hidden = { ...published, root: { props: { ...published.root.props, title: "Draft title", hidden: true } } };
    await stores!.drafts.save("sample-field-notes", hidden);
    // Only the samples, by name: real case studies come and go in content/, and so do copies of a sample. Sorted by slug
    // here, because content/site.json's order is edited on the live site. The order itself is tested in lib/content.
    const samples = ["sample-clinic-scheduling", "sample-draft", "sample-field-notes"];
    const listed = (await listForEditing(stores)).filter(({ slug }) => samples.includes(slug));
    expect(listed.sort((a, b) => a.slug.localeCompare(b.slug))).toEqual([
      { slug: "sample-clinic-scheduling", title: "Sample: Rethinking clinic scheduling", year: expect.any(Number), hidden: false, locked: false, offSite: false, labels: [], summary: expect.any(String), status: "Published" },
      { slug: "sample-draft", title: "Sample: A case study still being written", year: expect.any(Number), hidden: false, locked: false, offSite: false, labels: [], summary: expect.any(String), status: "Draft" },
      { slug: "sample-field-notes", title: "Draft title", year: expect.any(Number), hidden: true, locked: false, offSite: false, labels: [], summary: expect.any(String), status: "Unpublished changes" },
    ]);
  });

  it("lists a study it can't read by its slug, rather than failing the whole list", async () => {
    vi.spyOn(stores!.published, "read").mockRejectedValue(new Error("GitHub contents: not a readable file"));
    expect((await listForEditing(stores)).find(({ slug }) => slug === "sample-field-notes")).toMatchObject({ title: "sample-field-notes", hidden: false, status: "Published" });
  });

  it("sends a signed-out visitor to sign-in", async () => {
    cookie.value = undefined;
    const reads = [vi.spyOn(stores!.drafts, "list"), vi.spyOn(stores!.published, "list")];
    await expect(listForEditing(stores)).rejects.toThrow("redirect /edit/sign-in");
    for (const read of reads) expect(read).not.toHaveBeenCalled();
  });
});

describe("on live production", () => {
  beforeEach(() => vi.stubEnv("VERCEL_ENV", "production"));

  it("the editor's list leaves the samples out and keeps every other study", async () => {
    const slugs = (await listForEditing(stores)).map((study) => study.slug);
    expect(slugs.filter((slug) => slug.startsWith("sample-"))).toEqual([]);
    expect(slugs.length).toBeGreaterThan(0);
  });

  it("a sample's editor is not found", async () => {
    await expect(loadForEditing("sample-field-notes", stores)).rejects.toThrow("404");
  });
});

describe("off production", () => {
  it.each(["preview", undefined])("the samples stay in the editor's list (VERCEL_ENV %s)", async (env) => {
    vi.stubEnv("VERCEL_ENV", env as string);
    const slugs = (await listForEditing(stores)).map((study) => study.slug);
    expect(slugs).toEqual(expect.arrayContaining(["sample-clinic-scheduling", "sample-field-notes"]));
  });
});
