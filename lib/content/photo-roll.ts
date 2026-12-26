import { mediaFamily } from "../media/names";

/**
 * The photography page's own photos (Bernardo, Dec 26, 2026: "ditch flickr and go with my own storage"). They are
 * uploaded like a case study's images and kept under this name, which no case study can take (lib/edit/slugs).
 */
export const PHOTOS_SLUG = "photography";
/** The roll holds this many photos at most. */
export const PHOTOS_MAX = 300;
/** A page of the roll. */
export const PER_PAGE = 12;
/** The longest alt text a photo keeps. */
export const PHOTO_ALT_MAX = 300;

/** One photo of the roll: an upload's address and size, what it shows in words, and its file's name as it was chosen. */
export type RollPhoto = { src: string; alt: string; width: number; height: number; name?: string };

const PREFIX = `/media/${PHOTOS_SLUG}/`;
/** The upload's file name, when the address is one of the roll's own. */
export const photoFile = (src: string): string | null => (src.startsWith(PREFIX) && !src.slice(PREFIX.length).includes("/") ? src.slice(PREFIX.length) : null);

/** How many pages the roll has: one at least, so an empty roll is still a page. */
export const pagesOf = (count: number) => Math.max(1, Math.ceil(count / PER_PAGE));
/** The photos of one page, counted from 1. */
export const pageOf = <T>(photos: readonly T[], page: number): T[] => photos.slice((page - 1) * PER_PAGE, page * PER_PAGE);
/** A page's address: the first is the page itself. */
export const pageHref = (page: number) => (page <= 1 ? "/photography" : `/photography/${page}`);

/** Every file publish copies for these photos: each upload with its AVIF and smaller copies. */
export const photoMedia = (photos: readonly RollPhoto[]): string[] => [...new Set(photos.flatMap(({ src, width }) => mediaFamily(photoFile(src) ?? "", width)))];
