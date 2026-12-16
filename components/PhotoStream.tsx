import { photoSrcSet, photoUrl, type FlickrPhoto } from "@/lib/flickr/photos";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "2026-05-21" as "May 2026", read from the string so no time zone moves the month. */
export const takenLabel = (taken: string) => `${MONTHS[Number(taken.slice(5, 7)) - 1]} ${taken.slice(0, 4)}`;

/**
 * The photostream as Squarespace drew it: one column, every photo the same width and never cropped, a set gutter
 * between them (docs/specs/photography.md). A photo opens its Flickr page in a new tab. Its box holds its shape from
 * the first paint, so a slow image never moves the page. No photos: one line that says so. Always one element, so the
 * editor can frame it. `span` is how many of the 12 columns it fills. `still`: edit mode, where a photo is no link.
 */
export function PhotoStream({ photos, span, still = false }: { photos: FlickrPhoto[]; span: number; still?: boolean }) {
  if (photos.length === 0) return <p className="photos-none">No photos on the roll right now.</p>;
  // A column is at most 1280 / 12px, and about 7.4vw inside the gutters.
  const sizes = `(min-width: 700px) min(${Math.ceil((span * 1280) / 12)}px, ${Math.ceil(span * 7.4)}vw), 90vw`;
  return (
    <ol className="photos">
      {photos.map((photo, index) => {
        const shape = { aspectRatio: `${photo.width} / ${photo.height}` };
        const image = (
          // eslint-disable-next-line @next/next/no-img-element -- Flickr already serves every size; srcset picks one with no optimizer in between
          <img
            src={photoUrl(photo, "z")}
            srcSet={photoSrcSet(photo)}
            sizes={sizes}
            alt={photo.title || `Photo taken ${takenLabel(photo.taken)}`}
            loading={index < 2 ? "eager" : "lazy"}
            decoding="async"
          />
        );
        return (
          <li key={photo.id}>
            {still ? (
              <div style={shape}>{image}</div>
            ) : (
              <a href={photo.href} target="_blank" rel="noreferrer" style={shape}>
                {image}
              </a>
            )}
          </li>
        );
      })}
    </ol>
  );
}
