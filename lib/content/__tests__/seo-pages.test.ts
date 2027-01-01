import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import type { ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { CaseStudy } from "../schema";
import type { SiteSettings } from "../site";
import type { LockedStore } from "../../stores";

/**
 * What each public page and the sitemap tell a search engine, and what the hidden, locked and unpublished ones never
 * do (docs/specs/seo.md). The studies are copies of the samples, stood in for the build's; the store is a temp folder.
 */
const stand = vi.hoisted(() => ({
  /** Studies the build would hold beside its own, by slug. */
  studies: new Map<string, unknown>(),
  /** Slugs site.json lists as locked. */
  carded: [] as string[],
  /** A saved draft, by slug, and whether this request is a signed-in editor's preview. */
  drafts: new Map<string, unknown>(),
  preview: false,
  /** The private store, when a test needs one that fails or hangs. */
  store: undefined as unknown,
  /** site.json's photography page. */
  photography: undefined as unknown,
  /** What was asked for, in order. */
  asked: [] as string[],
}));
vi.mock("next/cache", () => ({ io: async () => {}, cacheLife: () => {} }));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined }), draftMode: async () => ({ isEnabled: stand.preview }) }));
vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("404");
  },
}));
vi.mock("next/server", async (original) => ({ ...(await original<typeof import("next/server")>()), connection: async () => void stand.asked.push("request") }));
vi.mock("@/lib/auth/gate", async (original) => ({ ...(await original<object>()), editorSession: async () => stand.preview }));
vi.mock("../repo", async (original) => {
  const repo = await original<typeof import("../repo")>();
  return {
    ...repo,
    getLinkableCaseStudy: (slug: string) => (stand.studies.get(slug) as CaseStudy | undefined) ?? repo.getLinkableCaseStudy(slug),
    listPublicCaseStudies: () => [...repo.listPublicCaseStudies(), ...([...stand.studies.values()] as CaseStudy[]).filter((study) => !repo.offPublic(study))],
    lockedCardSlugs: () => stand.carded,
  };
});
vi.mock("../site", async (original) => {
  const site = await original<typeof import("../site")>();
  return { ...site, getSiteSettings: () => ({ ...site.getSiteSettings(), photography: stand.photography }) as SiteSettings };
});
vi.mock("../../stores", async (original) => {
  const stores = await original<typeof import("../../stores")>();
  return {
    ...stores,
    getLockedStore: () => (stand.store as LockedStore | undefined) ?? stores.getLockedStore(),
    getDraftStores: () => ({ drafts: { load: async (slug: string) => (stand.drafts.has(slug) ? { doc: stand.drafts.get(slug) } : null) } }),
  };
});

const { getCaseStudy } = await import("../repo");
const { PER_PAGE } = await import("../photo-roll");
const { fsLockedStore } = await import("../../stores/fs");
const { default: sitemap } = await import("@/app/sitemap");
const { default: WorkPage, generateMetadata: studyMetadata } = await import("@/app/(site)/work/[slug]/page");
const { metadata: workMetadata } = await import("@/app/(site)/work/page");
const { metadata: homeMetadata } = await import("@/app/(site)/page");
const { metadata: siteMetadata } = await import("@/app/(site)/layout");
const { metadata: notFoundMetadata } = await import("@/app/not-found");
const { generateMetadata: photographyMetadata } = await import("@/app/(site)/photography/page");
const { generateMetadata: laterMetadata } = await import("@/app/(site)/photography/[page]/page");

type Props = CaseStudy["root"]["props"];
function copy(slug: string, props: Partial<Props> = {}): CaseStudy {
  const doc = structuredClone(getCaseStudy("sample-field-notes")!);
  return { ...doc, slug, root: { props: { ...doc.root.props, ...props } } };
}
const OPEN = "seo-page-open";
const HIDDEN = "seo-page-hidden";
const BARE = "seo-page-bare";
const CARDED = "seo-page-carded";
const DRAFT = "seo-page-draft";
const NOINDEX = { index: false, follow: false };

const at = (slug: string) => ({ params: Promise.resolve({ slug }), searchParams: Promise.resolve({}) });
/** The study's page as the server would send it. */
const html = async (slug: string) => renderToStaticMarkup((await WorkPage(at(slug))) as ReactElement);
const photos = (count: number) => ({ sentence: "I take long walks and notice things.", photos: Array.from({ length: count }, (_, n) => ({ src: `/media/photography/${String(n).padStart(24, "0")}.webp`, alt: "", width: 10, height: 10 })) });

let lockedDir: string;
beforeEach(() => {
  vi.unstubAllEnvs();
  vi.useRealTimers();
  vi.restoreAllMocks();
  lockedDir = fs.mkdtempSync(path.join(os.tmpdir(), "seo-locked-"));
  vi.stubEnv("STORE", "fs");
  vi.stubEnv("STORE_FS_LOCKED_DIR", lockedDir);
  stand.studies = new Map<string, unknown>([
    [OPEN, copy(OPEN, { labels: ["Research"] })],
    [HIDDEN, copy(HIDDEN, { hidden: true })],
    [BARE, copy(BARE, { seo: { title: " ", description: "", ogImage: null }, summary: { type: "doc", content: [] } as Props["summary"] })],
    [CARDED, copy(CARDED)],
  ]);
  stand.carded = [CARDED];
  stand.drafts = new Map();
  stand.preview = false;
  stand.store = undefined;
  stand.photography = photos(PER_PAGE * 2 + 1);
  stand.asked = [];
});

describe("titles, descriptions and addresses", () => {
  it("home: its own whole title, its own address, the tag that proves the site is his to Google, and the site's sentence for a description", () => {
    expect(homeMetadata).toEqual({ title: { absolute: "Bernardo Garcia, Principal Product Designer" }, alternates: { canonical: "https://bernardodesigns.com" }, verification: { google: "DCEzOBo-pxKo8oc15FfhFBMPrvJ-QdstRYxddvCeW1s" } });
  });

  it("every other public page's title ends in his name, by the site layout, which sets no address for them to inherit", () => {
    expect(siteMetadata).toEqual({ title: { template: "%s | Bernardo Garcia", default: "Bernardo Garcia" } });
  });

  it("the 404 keeps its title whole, also where it answers for a page under the site layout", () => {
    expect(notFoundMetadata).toEqual({ title: { absolute: "Not found" } });
  });

  it("the work list: a description and an address of its own", () => {
    expect(workMetadata).toEqual({ title: "Work", description: "Case studies by Bernardo Garcia, a principal product designer working across AI products, design systems and code.", alternates: { canonical: "https://bernardodesigns.com/work" } });
  });

  it("a public study: its search title, its stored description and its own address", async () => {
    expect(await studyMetadata(at(OPEN))).toEqual({ title: "Sample field notes case study", description: "Placeholder description for the field notes sample.", alternates: { canonical: `https://bernardodesigns.com/work/${OPEN}` } });
  });

  it("a study with no search title and no words: its headline, and no description of its own", async () => {
    expect(await studyMetadata(at(BARE))).toEqual({ title: "Sample: A field notes app for researchers", alternates: { canonical: `https://bernardodesigns.com/work/${BARE}` } });
  });

  it("a hidden study: still not indexed, and no address of its own", async () => {
    const metadata = await studyMetadata(at(HIDDEN));
    expect(metadata.robots).toEqual(NOINDEX);
    expect(metadata).not.toHaveProperty("alternates");
  });

  it("a study site.json lists as locked, with a file beside its card: no address of its own, as the sitemap has none", async () => {
    expect(await studyMetadata(at(CARDED))).not.toHaveProperty("alternates");
  });

  it("a draft preview: no address of its own, of a public study or an unpublished one", async () => {
    stand.preview = true;
    stand.drafts.set(OPEN, copy(OPEN, { title: "A draft's headline", seo: { title: "", description: "", ogImage: null } }));
    stand.drafts.set(DRAFT, copy(DRAFT));
    for (const slug of [OPEN, DRAFT]) expect(await studyMetadata(at(slug))).not.toHaveProperty("alternates");
    expect((await studyMetadata(at(OPEN))).title).toBe("A draft's headline");
    // The cookie alone shows no draft: the published page, with its address.
    stand.preview = false;
    expect((await studyMetadata(at(OPEN))).alternates).toEqual({ canonical: `https://bernardodesigns.com/work/${OPEN}` });
  });

  it("photography: the fixed sentence, then the page's own when site.json has one", () => {
    expect(photographyMetadata()).toEqual({ title: "Photography", description: "Photographs by Bernardo Garcia. I take long walks and notice things.", alternates: { canonical: "https://bernardodesigns.com/photography" } });
    stand.photography = undefined;
    expect(photographyMetadata().description).toBe("Photographs by Bernardo Garcia.");
  });

  it("a later page of the roll names its number and its own address; one past the end, or none at all, names neither", async () => {
    const later = (page: string) => laterMetadata({ params: Promise.resolve({ page }) });
    for (const page of [2, 3]) expect(await later(String(page))).toEqual({ title: `Photography, page ${page}`, description: `Photographs by Bernardo Garcia, page ${page}.`, alternates: { canonical: `https://bernardodesigns.com/photography/${page}` } });
    for (const page of ["4", "1", "0", "02", "two"]) expect(await later(page)).toEqual({ title: `Photography, page ${page}` });
  });

  it("the photography page behind the password: what it was, with no address and no sentence", async () => {
    for (const page of ["~1", "~2"]) expect(await laterMetadata({ params: Promise.resolve({ page }) })).toEqual({ title: "Photography", robots: NOINDEX });
  });
});

describe("structured data on a study's page", () => {
  const SCRIPT = /<script type="application\/ld\+json">(.*?)<\/script>/g;
  const scripts = (sent: string) => [...sent.matchAll(SCRIPT)].map(([, text]) => JSON.parse(text));

  it("a public study carries one script: the article and the way down to it", async () => {
    const found = scripts(await html(OPEN));
    expect(found).toHaveLength(1);
    const [article, crumbs] = found[0]["@graph"];
    expect([article["@type"], article.headline, article.url, article.keywords]).toEqual(["Article", "Sample: A field notes app for researchers", `https://bernardodesigns.com/work/${OPEN}`, ["Research"]]);
    expect(crumbs.itemListElement.map((crumb: { name: string }) => crumb.name)).toEqual(["Home", "Work", "Sample: A field notes app for researchers"]);
  });

  it("a hostile title cannot close the script", async () => {
    stand.studies.set(OPEN, copy(OPEN, { title: "</script><script>alert(1)</script>" }));
    const sent = await html(OPEN);
    expect(sent.match(/<script/g)).toHaveLength(1);
    expect(scripts(sent)[0]["@graph"][0].headline).toBe("</script><script>alert(1)</script>");
  });

  it("a hidden study, one site.json lists as locked, and a draft preview carry none", async () => {
    for (const slug of [HIDDEN, CARDED]) expect(await html(slug)).not.toContain("ld+json");
    stand.preview = true;
    stand.drafts.set(OPEN, copy(OPEN));
    const preview = await html(OPEN);
    expect(preview).toContain("Draft preview.");
    expect(preview).not.toContain("ld+json");
  });
});

describe("the sitemap, as it is served", () => {
  const urls = async () => (await sitemap()).map(({ url }) => url);
  /** A store that answers the sitemap's two questions as told, and nothing else. */
  const failing = (photosClosed: LockedStore["photosClosed"], list: LockedStore["list"]) => ({ photosClosed, list }) as LockedStore;

  it("lists the build's public studies and photography, and never a hidden study or one site.json lists as locked", async () => {
    const listed = await urls();
    expect(listed.slice(0, 2)).toEqual(["https://bernardodesigns.com", "https://bernardodesigns.com/work"]);
    expect(listed).toContain(`https://bernardodesigns.com/work/${OPEN}`);
    expect(listed).toContain("https://bernardodesigns.com/work/sample-field-notes");
    expect(listed.at(-1)).toBe("https://bernardodesigns.com/photography");
    for (const slug of [HIDDEN, CARDED]) expect(listed.join(" ")).not.toContain(slug);
    expect(await sitemap()).toContainEqual({ url: `https://bernardodesigns.com/work/${OPEN}`, lastModified: "2026-12-09T18:00:00Z" });
    for (const entry of await sitemap()) expect(Object.keys(entry).filter((key) => key !== "url" && key !== "lastModified")).toEqual([]);
  });

  it("never names a study the private store holds as locked, though this build's files and site.json still show it to everyone", async () => {
    // Locked a minute ago, or a private copy that outlived an unlock: the build knows nothing of either.
    const store = fsLockedStore(lockedDir);
    await store.commit({ slug: OPEN, doc: copy(OPEN, { hidden: true }), expect: null, media: [], readMedia: async () => null });
    const listed = await urls();
    expect(listed.join(" ")).not.toContain(OPEN);
    // Nothing else goes with it.
    expect(listed).toContain(`https://bernardodesigns.com/work/${BARE}`);
    expect(listed.at(-1)).toBe("https://bernardodesigns.com/photography");
    await store.remove(OPEN);
    expect(await urls()).toContain(`https://bernardodesigns.com/work/${OPEN}`);
  });

  it("asks for the request before it asks the store, and asks the store once: both questions side by side", async () => {
    const store = fsLockedStore(lockedDir);
    stand.store = { ...store, photosClosed: async () => (stand.asked.push("photos"), false), list: async () => (stand.asked.push("list"), []) };
    await sitemap();
    expect(stand.asked[0]).toBe("request");
    expect(stand.asked.slice(1).sort()).toEqual(["list", "photos"]);
  });

  it("leaves photography out while the store says that page is hidden, and puts it back when it shows again", async () => {
    await fsLockedStore(lockedDir).setPhotosClosed(true);
    const hidden = await urls();
    expect(hidden.join(" ")).not.toContain("photography");
    expect(hidden).toContain(`https://bernardodesigns.com/work/${OPEN}`);
    await fsLockedStore(lockedDir).setPhotosClosed(false);
    expect(await urls()).toContain("https://bernardodesigns.com/photography");
  });

  it("fails closed: home and the work list alone when the store fails on either question, has no credentials, or doesn't answer within 3 seconds", async () => {
    const BARE_MAP = ["https://bernardodesigns.com", "https://bernardodesigns.com/work"];
    const said = vi.spyOn(console, "error").mockImplementation(() => {});
    const down = async () => {
      throw new Error("store down");
    };
    // Either question failing is no answer: a study may be locked, or photography hidden, and nothing says which.
    for (const store of [failing(down, async () => []), failing(async () => false, down), failing(down, down)]) {
      said.mockClear();
      stand.store = store;
      expect(await urls()).toEqual(BARE_MAP);
      expect(said).toHaveBeenCalledWith(expect.stringContaining("store down"));
    }

    stand.store = undefined;
    vi.stubEnv("STORE", "remote");
    vi.stubEnv("BLOB_STORE_ID", "");
    vi.stubEnv("BLOB_READ_WRITE_TOKEN", "");
    expect(await urls()).toEqual(BARE_MAP);

    vi.useFakeTimers();
    const never = () => new Promise<never>(() => {});
    for (const store of [failing(never, async () => []), failing(async () => false, never)]) {
      stand.store = store;
      const answer: { listed?: string[] } = {};
      void urls().then((listed) => (answer.listed = listed));
      await vi.advanceTimersByTimeAsync(2900);
      expect(answer.listed).toBeUndefined();
      await vi.advanceTimersByTimeAsync(100);
      expect(answer.listed).toEqual(BARE_MAP);
    }
  });
});
