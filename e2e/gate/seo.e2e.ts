import fs from "node:fs";
import path from "node:path";
import { expect, test, type APIRequestContext } from "@playwright/test";
import { fsLockedStore } from "../../lib/stores/fs";
import { LOCKED_DIR, PUBLISH_ROOT, TEST_PASSWORD } from "./playwright.config";

/**
 * What a search engine reads (Bernardo, Jan 1, 2027: "Yes let's do SEO today"): each public page says what it is and
 * names its own address, the sitemap lists what is public, and nothing hidden or locked is told. docs/specs/seo.md.
 * The photography page's lock and the whole site's close pages for every test, so they are tried in site-lock.e2e.ts.
 */
const SITE = "https://bernardodesigns.com";
const SENTENCE = "I’m a principal product designer shaping concepts into code using the latest technologies.";
// A platform's reader, which Next gives the whole head at once.
const READER = { "user-agent": "LinkedInBot/1.0 (compatible; Mozilla/5.0; Apache-HttpClient +http://www.linkedin.com)" };

// The build's own files: what it was made from, which a publish changes. Read here so no test names a real study.
const REPO = path.join(__dirname, "../..");
type Stored = { slug: string; updatedAt: string; root: { props: { hidden: boolean; offSite?: boolean } } };
const STUDIES: Stored[] = fs
  .readdirSync(path.join(REPO, "content/case-studies"))
  .filter((file) => file.endsWith(".json"))
  .map((file) => JSON.parse(fs.readFileSync(path.join(REPO, "content/case-studies", file), "utf8")));
const SITE_JSON: { locked?: { slug: string }[]; photography?: { sentence?: string; photos?: unknown[] } } = JSON.parse(fs.readFileSync(path.join(REPO, "content/site.json"), "utf8"));
const CARDED = (SITE_JSON.locked ?? []).map((card) => card.slug);

const plain = (text: string) => text.replace(/&quot;/g, '"').replace(/&#x27;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
/** What a page's head says, and the structured data in its body. */
function told(html: string) {
  const head = html.slice(0, html.indexOf("</head>"));
  const meta = (name: string) => {
    const found = head.match(new RegExp(`<meta name="${name}" content="([^"]*)"`));
    return found ? plain(found[1]) : undefined;
  };
  const title = head.match(/<title>([^<]*)<\/title>/);
  const canonical = html.match(/<link rel="canonical" href="([^"]*)"/);
  return {
    title: title ? plain(title[1]) : undefined,
    description: meta("description"),
    robots: meta("robots"),
    canonical: canonical ? plain(canonical[1]) : undefined,
    data: [...html.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/g)].map(([, text]) => JSON.parse(text)),
  };
}
const read = async (request: APIRequestContext, at: string) => {
  const answer = await request.get(at, { headers: READER, maxRedirects: 0 });
  return { status: answer.status(), ...told(await answer.text()) };
};
const sitemap = async (request: APIRequestContext) => {
  const answer = await request.get("/sitemap.xml");
  const body = await answer.text();
  return { answer, body, locs: [...body.matchAll(/<loc>([^<]*)<\/loc>/g)].map(([, loc]) => loc) };
};

const PERSON = { "@type": "Person", "@id": `${SITE}/#person`, name: "Bernardo Garcia", url: SITE };

test("home, the work list and photography each say what they are and name their own address", async ({ request }) => {
  const home = await read(request, "/");
  expect([home.status, home.title, home.description, home.canonical, home.robots]).toEqual([200, "Bernardo Garcia, Principal Product Designer", SENTENCE, SITE, undefined]);
  // One script: the site, and a profile page about him.
  expect(home.data).toEqual([
    {
      "@context": "https://schema.org",
      "@graph": [
        { "@type": "WebSite", "@id": `${SITE}/#website`, name: "Bernardo Garcia", alternateName: ["Bernardo Designs", "bernardodesigns.com"], url: SITE },
        {
          "@type": "ProfilePage",
          mainEntity: { ...PERSON, jobTitle: "Principal Product Designer", description: SENTENCE, sameAs: ["https://github.com/BernardoDesigns", "https://www.linkedin.com/in/bernardodesigns/", "https://www.flickr.com/photos/76783207@N05"] },
        },
      ],
    },
  ]);

  const work = await read(request, "/work");
  expect([work.status, work.title, work.canonical, work.robots]).toEqual([200, "Work | Bernardo Garcia", `${SITE}/work`, undefined]);
  expect(work.description).toBe("Case studies by Bernardo Garcia, a principal product designer working across AI products, design systems and code.");
  expect(work.data).toEqual([]);

  const photography = await read(request, "/photography");
  expect([photography.status, photography.title, photography.canonical, photography.robots]).toEqual([200, "Photography | Bernardo Garcia", `${SITE}/photography`, undefined]);
  // The fixed sentence, then the page's own when site.json has one.
  const own = SITE_JSON.photography?.sentence?.trim();
  expect(photography.description).toBe(`Photographs by Bernardo Garcia.${own ? ` ${own}` : ""}`);
  expect(photography.data).toEqual([]);

  // A later page of the roll, while the build's roll has one, names its number and its own address.
  const pages = Math.max(1, Math.ceil((SITE_JSON.photography?.photos?.length ?? 0) / 12));
  if (pages > 1) {
    const later = await read(request, "/photography/2");
    expect([later.status, later.title, later.description, later.canonical]).toEqual([200, "Photography, page 2 | Bernardo Garcia", "Photographs by Bernardo Garcia, page 2.", `${SITE}/photography/2`]);
    expect(later.data).toEqual([]);
  }
  // A page past the roll's end is no page: the 404, under its own title, naming no address.
  const past = await read(request, `/photography/${pages + 1}`);
  expect([past.status, past.title, past.canonical, past.data]).toEqual([404, "Not found", undefined, []]);
});

test("a public study: its search title and description, its own address, and the article as structured data", async ({ request }) => {
  const notes = await read(request, "/work/sample-field-notes");
  expect([notes.status, notes.title, notes.description, notes.canonical, notes.robots]).toEqual([200, "Sample field notes case study | Bernardo Garcia", "Placeholder description for the field notes sample.", `${SITE}/work/sample-field-notes`, undefined]);
  expect(notes.data).toEqual([
    {
      "@context": "https://schema.org",
      "@graph": [
        {
          "@type": "Article",
          headline: "Sample: A field notes app for researchers",
          description: "Placeholder description for the field notes sample.",
          url: `${SITE}/work/sample-field-notes`,
          dateModified: "2026-12-09T18:00:00Z",
          author: PERSON,
          isPartOf: { "@id": `${SITE}/#website` },
        },
        {
          "@type": "BreadcrumbList",
          itemListElement: [
            { "@type": "ListItem", position: 1, name: "Home", item: SITE },
            { "@type": "ListItem", position: 2, name: "Work", item: `${SITE}/work` },
            { "@type": "ListItem", position: 3, name: "Sample: A field notes app for researchers", item: `${SITE}/work/sample-field-notes` },
          ],
        },
      ],
    },
  ]);

  // No search title or description stored: the headline, and the summary's own words.
  const clinic = await read(request, "/work/sample-clinic-scheduling");
  expect([clinic.status, clinic.title, clinic.canonical]).toEqual([200, "Sample: Rethinking clinic scheduling | Bernardo Garcia", `${SITE}/work/sample-clinic-scheduling`]);
  expect(clinic.description).toBe("Placeholder case study. It exists so every launch block has real data to render and test against.");
  expect(clinic.data[0]["@graph"][0]).toMatchObject({ "@type": "Article", headline: "Sample: Rethinking clinic scheduling", description: clinic.description });
});

test("the script sits inside the page's main, on home and on a study, and nowhere on the other pages", async ({ page }) => {
  for (const at of ["/", "/work/sample-field-notes"]) {
    await page.goto(at);
    await expect(page.locator('script[type="application/ld+json"]')).toHaveCount(1);
    await expect(page.locator('main > script[type="application/ld+json"]')).toHaveCount(1);
  }
  for (const at of ["/work", "/photography"]) {
    await page.goto(at);
    await expect(page.locator('script[type="application/ld+json"]')).toHaveCount(0);
  }
});

test("robots.txt allows everything but the API and names the sitemap, and no page that is hidden, locked or the editor's", async ({ request }) => {
  const answer = await request.get("/robots.txt");
  expect(answer.status()).toBe(200);
  expect(answer.headers()["content-type"]).toContain("text/plain");
  expect((await answer.text()).trim().split(/\n+/)).toEqual(["User-Agent: *", "Allow: /", "Disallow: /api/", `Sitemap: ${SITE}/sitemap.xml`]);
});

test("the sitemap lists home, the work list, every public study and photography by whole addresses, and never a hidden study", async ({ request }) => {
  const { answer, body, locs } = await sitemap(request);
  expect(answer.status()).toBe(200);
  expect(answer.headers()["content-type"]).toContain("xml");
  expect(body).toContain("<urlset");
  // The studies the build's files show to everyone: not hidden, and not listed as locked in its site.json.
  // One the private store alone holds as locked closes its page for every test, so it is tried in site-lock.e2e.ts.
  const open = STUDIES.filter((study) => !study.root.props.hidden && !CARDED.includes(study.slug));
  expect(open.map((study) => study.slug)).toContain("sample-field-notes");
  expect([...locs].sort()).toEqual([SITE, `${SITE}/work`, `${SITE}/photography`, ...open.map((study) => `${SITE}/work/${study.slug}`)].sort());
  expect(locs.slice(0, 2)).toEqual([SITE, `${SITE}/work`]);
  // A study says when it last changed; nothing says how often it does or how much it matters.
  for (const study of open) expect(body).toContain(`<loc>${SITE}/work/${study.slug}</loc>\n<lastmod>${study.updatedAt}</lastmod>`);
  expect(body.match(/<lastmod>/g)).toHaveLength(open.length);
  expect(body).not.toMatch(/<priority>|<changefreq>/);
  expect(body).not.toMatch(/\/edit|\/api\/|under-construction|~/);

  // Every study the build's files mark hidden: absent, and its own page, where it has one, is told to nobody.
  for (const { slug } of STUDIES.filter((study) => study.root.props.hidden)) {
    expect(body, slug).not.toContain(slug);
    const hidden = await read(request, `/work/${slug}`);
    if (hidden.status !== 200) continue;
    expect([hidden.robots, hidden.canonical, hidden.data], slug).toEqual(["noindex, nofollow", undefined, []]);
  }
});

test("a locked study is told to nobody, as the page that asks for the password or opened", async ({ page, request }) => {
  const SLUG = "e2e-seo-locked";
  const TITLE = "E2E locked study for the search engines";
  const locked = fsLockedStore(LOCKED_DIR);
  const sample = JSON.parse(fs.readFileSync(path.join(PUBLISH_ROOT, "content", "sample-field-notes.json"), "utf8"));
  const doc = structuredClone({ ...sample, slug: SLUG });
  // Hidden, as the other tests' locked studies are: one the index lists would get a card in another test's publish.
  Object.assign(doc.root.props, { title: TITLE, hidden: true, seo: { ...doc.root.props.seo, title: "" } });
  if (!(await locked.has(SLUG))) await locked.commit({ slug: SLUG, doc, expect: null, media: [], readMedia: async () => null });
  try {
    for (const at of [`/work/${SLUG}`, `/work/${SLUG}?password=1`]) {
      const gate = await read(request, at);
      // Its metadata is what it was, but for the title's ending: no description of its own, no address, no data.
      expect([gate.status, gate.title, gate.description, gate.robots, gate.canonical, gate.data], at).toEqual([200, "Private case study | Bernardo Garcia", SENTENCE, "noindex, nofollow", undefined, []]);
    }
    expect((await sitemap(request)).body).not.toContain(SLUG);

    // Opened, here by the signed-in editor: the study's own title, and still nothing for a search engine.
    await page.goto("/edit/sign-in");
    await page.getByLabel("Password").fill(TEST_PASSWORD);
    await page.getByRole("button", { name: "Start editing" }).click();
    await expect(page).toHaveURL("/edit", { timeout: 10_000 });
    const opened = await read(page.request, `/work/${SLUG}`);
    expect([opened.status, opened.title, opened.description, opened.robots, opened.canonical, opened.data]).toEqual([200, `${TITLE} | Bernardo Garcia`, SENTENCE, "noindex, nofollow", undefined, []]);
    expect((await sitemap(page.request)).body).not.toContain(SLUG);
  } finally {
    await locked.remove(SLUG);
  }
});

test("the 404 and the editor keep their titles, and name no address", async ({ request }) => {
  const missing = await read(request, "/work/e2e-no-such-study");
  expect([missing.status, missing.title, missing.canonical, missing.data]).toEqual([404, "Not found", undefined, []]);
  const signIn = await read(request, "/edit/sign-in");
  expect(signIn.title).not.toContain("|");
  expect([signIn.canonical, signIn.data]).toEqual([undefined, []]);
});

test("the old gridspace-sift address goes to the work list for now, not for good to a page that isn't there", async ({ request }) => {
  const old = await request.get("/projects/gridspace-sift", { maxRedirects: 0 });
  expect([old.status(), old.headers().location]).toEqual([307, "/work"]);
  // An old study that has a page here still moves for good.
  const moved = await request.get("/projects/humblebundle", { maxRedirects: 0 });
  expect([moved.status(), moved.headers().location]).toEqual([308, "/work/humblebundle"]);
});
