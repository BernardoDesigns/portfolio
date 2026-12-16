import { beforeEach, describe, expect, it, vi } from "vitest";

const life = vi.hoisted(() => ({ calls: [] as string[] }));
vi.mock("next/cache", () => ({ cacheLife: (profile: string) => life.calls.push(profile) }));
const { getFlickrPhotos, FALLBACK, photoSrcSet, photoUrl } = await import("../photos");

const fetchMock = vi.fn<typeof fetch>();

/** One item in the public feed's JSON shape. */
function item(id: number, { width = 240, height = 180, title = " ", media }: { width?: number; height?: number; title?: string; media?: string } = {}) {
  const m = media ?? `https://live.staticflickr.com/65535/${id}_abc123def4_m.jpg`;
  return {
    title,
    link: `https://www.flickr.com/photos/76783207@N05/${id}/`,
    media: { m },
    date_taken: "2026-05-21T19:29:31-08:00",
    description: ` <p><a href="x">Bellwether Designs</a> posted a photo:</p> <p><a href="x" title=" "><img src="${m}" width="${width}" height="${height}" alt=" " /></a></p> `,
    published: "2026-05-22T19:07:28Z",
  };
}
const feed = (items: unknown[]) => Response.json({ title: "Uploads from Bellwether Designs", items });

beforeEach(() => {
  vi.stubGlobal("fetch", fetchMock);
  fetchMock.mockReset();
  life.calls = [];
});

describe("getFlickrPhotos", () => {
  it("asks the public feed for the photostream with a timeout, and gives each photo its shape", async () => {
    fetchMock.mockResolvedValue(feed([item(1, { width: 135, height: 240 }), item(2, { title: " City of Angels " })]));
    const photos = await getFlickrPhotos();
    expect(photos).toEqual([
      { id: "1", title: "", href: "https://www.flickr.com/photos/76783207@N05/1/", src: "https://live.staticflickr.com/65535/1_abc123def4", width: 135, height: 240, taken: "2026-05-21" },
      { id: "2", title: "City of Angels", href: "https://www.flickr.com/photos/76783207@N05/2/", src: "https://live.staticflickr.com/65535/2_abc123def4", width: 240, height: 180, taken: "2026-05-21" },
    ]);
    expect(life.calls).toEqual(["days"]);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("https://www.flickr.com/services/feeds/photos_public.gne?id=76783207@N05&format=json&nojsoncallback=1");
    expect(init?.signal).toBeInstanceOf(AbortSignal);
  });

  it("keeps at most 20, and drops an item whose image is not on Flickr's image host", async () => {
    fetchMock.mockResolvedValue(feed([item(1, { media: "https://evil.example/1_abc_m.jpg" }), ...Array.from({ length: 24 }, (_, i) => item(i + 2))]));
    const photos = await getFlickrPhotos();
    expect(photos).toHaveLength(20);
    expect(photos[0].id).toBe("2");
  });

  it("gives an empty stream as empty, cached for days", async () => {
    fetchMock.mockResolvedValue(feed([]));
    expect(await getFlickrPhotos()).toEqual([]);
    expect(life.calls).toEqual(["days"]);
  });

  it.each([
    ["offline", () => Promise.reject(new Error("offline"))],
    ["a 503", () => Promise.resolve(new Response("down", { status: 503 }))],
    ["not JSON", () => Promise.resolve(new Response("<html>"))],
    ["another shape", () => Promise.resolve(Response.json({ stat: "fail" }))],
    ["items none of which can be read", () => Promise.resolve(feed([item(1, { media: "https://evil.example/1_abc_m.jpg" })]))],
  ])("gives the snapshot on %s, cached for minutes", async (_name, respond) => {
    fetchMock.mockImplementation(respond);
    expect(await getFlickrPhotos()).toBe(FALLBACK);
    expect(life.calls).toEqual(["minutes"]);
  });

  it("has a snapshot of 20 real photos", () => {
    expect(FALLBACK).toHaveLength(20);
    expect(new Set(FALLBACK.map((p) => p.id)).size).toBe(20);
  });
});

describe("photo sizes", () => {
  const tall = { id: "1", title: "", href: "", src: "https://live.staticflickr.com/1/1_a", width: 135, height: 240, taken: "2026-05-21" };
  it("names a size by Flickr's suffix", () => expect(photoUrl(tall, "b")).toBe("https://live.staticflickr.com/1/1_a_b.jpg"));
  it("states each size's real width: the long edge for a wide photo, scaled for a tall one", () => {
    expect(photoSrcSet({ ...tall, width: 240, height: 180 })).toBe(
      "https://live.staticflickr.com/1/1_a_n.jpg 320w, https://live.staticflickr.com/1/1_a_z.jpg 640w, https://live.staticflickr.com/1/1_a_c.jpg 800w, https://live.staticflickr.com/1/1_a_b.jpg 1024w",
    );
    expect(photoSrcSet(tall)).toContain("_b.jpg 576w");
  });
});
