import { cacheLife } from "next/cache";
import { z } from "zod";
import fixture from "@/content/fixtures/flickr-photos.json";

/**
 * One photo of the public photostream. `src` is the image's address on Flickr's image host without its size suffix
 * (see `photoUrl`), `width` and `height` give its shape (the small size's pixels, so use them as a ratio), `taken` is
 * YYYY-MM-DD, and `title` is empty when the photo has none.
 */
export type FlickrPhoto = { id: string; title: string; href: string; src: string; width: number; height: number; taken: string };

export const FLICKR_USER = "76783207@N05";
export const PHOTOSTREAM = `https://www.flickr.com/photos/${FLICKR_USER}`;
const FEED = `https://www.flickr.com/services/feeds/photos_public.gne?id=${FLICKR_USER}&format=json&nojsoncallback=1`;
/** The public feed never gives more than its latest 20. */
const MOST = 20;

const photo = z.object({
  id: z.string().regex(/^\d+$/),
  title: z.string(),
  href: z.string().startsWith(`${PHOTOSTREAM}/`),
  // Flickr's image host only: the page puts this in an img, so nothing else gets through.
  src: z.string().regex(/^https:\/\/(live|farm\d+)\.staticflickr\.com\/\d+\/\d+_[0-9a-f]+$/),
  width: z.number().int().positive(),
  height: z.number().int().positive(),
  taken: z.iso.date(),
});
const photos = z.array(photo).max(MOST);
const answer = z.object({
  items: z.array(z.object({ title: z.string(), link: z.string(), media: z.object({ m: z.string() }), date_taken: z.string(), description: z.string() })),
});

/** The snapshot in content/fixtures, so the page still shows photos when Flickr's feed doesn't answer. */
export const FALLBACK: FlickrPhoto[] = photos.parse(fixture);

/** Flickr's size suffixes and the long edge each one is cut to. */
const SIZES = { n: 320, z: 640, c: 800, b: 1024 } as const;

/** The photo's file at one of Flickr's sizes. */
export const photoUrl = (photo: FlickrPhoto, size: keyof typeof SIZES) => `${photo.src}_${size}.jpg`;

/** Every size as a srcset, each with the width it has for this photo's shape. */
export function photoSrcSet(photo: FlickrPhoto): string {
  const wide = Math.min(1, photo.width / photo.height);
  return (Object.keys(SIZES) as (keyof typeof SIZES)[]).map((size) => `${photoUrl(photo, size)} ${Math.round(SIZES[size] * wide)}w`).join(", ");
}

function fromItem(item: z.infer<typeof answer>["items"][number]): FlickrPhoto | null {
  const width = Number(/\bwidth="(\d+)"/.exec(item.description)?.[1]);
  const height = Number(/\bheight="(\d+)"/.exec(item.description)?.[1]);
  const parsed = photo.safeParse({
    id: /\/(\d+)\/?$/.exec(item.link)?.[1],
    title: item.title.trim(),
    href: item.link,
    src: item.media.m.replace(/_m\.jpg$/, ""),
    width,
    height,
    taken: item.date_taken.slice(0, 10),
  });
  return parsed.success ? parsed.data : null;
}

/**
 * The latest public photos from Flickr's feed, newest first as the feed gives them. The feed needs no key. Cached a
 * day; a failure is cached for minutes and answered with the fallback, so the page renders and the next try comes
 * soon. An answer with no photos is a real answer (an empty stream), and one where no item can be read is a failure.
 */
async function fetchPhotos(): Promise<FlickrPhoto[]> {
  "use cache";
  const response = await fetch(FEED, { signal: AbortSignal.timeout(8000) }).catch(() => null);
  const parsed = answer.safeParse(response?.ok ? await response.json().catch(() => null) : null);
  const read = parsed.success ? parsed.data.items.map(fromItem).filter((item) => item !== null).slice(0, MOST) : [];
  if (!parsed.success || (parsed.data.items.length > 0 && read.length === 0)) {
    cacheLife("minutes");
    return FALLBACK;
  }
  cacheLife("days");
  return read;
}

/** Bernardo's latest public Flickr photos, for the site to draw. Never throws. */
export async function getFlickrPhotos(): Promise<FlickrPhoto[]> {
  return fetchPhotos().catch(() => FALLBACK);
}
