import { expect, test } from "@playwright/test";

/**
 * The share card (Bernardo, Dec 30, 2026): every public page names the same picture in its head, by a whole address
 * on his domain, with its size and its words, and the picture is there. docs/specs/share-card.md.
 */
const PAGES = ["/", "/work", "/work/sample-field-notes", "/photography"];
const SENTENCE = "I’m a principal product designer shaping concepts into code using the latest technologies.";
// A platform's reader, which Next gives the whole head at once.
const READER = { "user-agent": "LinkedInBot/1.0 (compatible; Mozilla/5.0; Apache-HttpClient +http://www.linkedin.com)" };

const tag = (html: string, key: string) => {
  const found = html.match(new RegExp(`<meta (?:property|name)="${key}" content="([^"]*)"`));
  return found ? found[1].replace(/&amp;/g, "&") : undefined;
};

test("every public page names the share card, and the picture is there", async ({ request }) => {
  for (const page of PAGES) {
    const answer = await request.get(page, { headers: READER });
    expect(answer.status(), page).toBe(200);
    const html = await answer.text();
    const head = html.slice(0, html.indexOf("</head>"));
    const picture = tag(head, "og:image");
    expect(picture, page).toMatch(/^https:\/\/bernardodesigns\.com\/opengraph-image\.jpg(\?.*)?$/);
    expect(tag(head, "twitter:image"), page).toBe(picture);
    expect([tag(head, "og:image:width"), tag(head, "og:image:height"), tag(head, "og:image:type")], page).toEqual(["1200", "630", "image/jpeg"]);
    expect(tag(head, "og:image:alt"), page).toMatch(/^Bernardo Garcia /);
    expect(tag(head, "twitter:card"), page).toBe("summary_large_image");
    expect(tag(head, "og:title"), page).toBe("Bernardo Garcia");
    expect(tag(head, "og:site_name"), page).toBe("Bernardo Garcia");
    // The card's words are the site's own sentence on every page. A page's description for a search result is its
    // own now (docs/specs/seo.md, e2e/gate/seo.e2e.ts), and the card does not follow it.
    expect(tag(head, "og:description"), page).toBe(SENTENCE);

    // The same picture from this server, by the path and stamp the page gave.
    const { pathname, search } = new URL(picture!);
    const file = await request.get(pathname + search);
    expect(file.status(), page).toBe(200);
    expect(file.headers()["content-type"], page).toBe("image/jpeg");
    expect((await file.body()).length, page).toBeGreaterThan(100_000);
  }
});
