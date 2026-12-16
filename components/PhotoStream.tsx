import { photoSrcSet, photoUrl, type FlickrPhoto } from "@/lib/flickr/photos";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "2026-05-21" as "May 2026", read from the string so no time zone moves the month. */
export const takenLabel = (taken: string) => `${MONTHS[Number(taken.slice(5, 7)) - 1]} ${taken.slice(0, 4)}`;

/**
 * The photostream as Squarespace drew it: one centered column, every photo the same width and never cropped, a set
 * gutter between them (docs/specs/photography.md). A photo opens its Flickr page in a new tab. Its box holds its shape
 * from the first paint, so a slow image never moves the page. No photos: one line that says so.
 */
export function PhotoStream({ photos, more }: { photos: FlickrPhoto[]; more: string }) {
  return (
    <>
      {photos.length === 0 ? (
        <p className="photos-none">No photos on the roll right now.</p>
      ) : (
        <ol className="photos">
          {photos.map((photo, index) => (
            <li key={photo.id}>
              <a href={photo.href} target="_blank" rel="noreferrer" style={{ aspectRatio: `${photo.width} / ${photo.height}` }}>
                {/* eslint-disable-next-line @next/next/no-img-element -- Flickr already serves every size; srcset picks one with no optimizer in between */}
                <img
                  src={photoUrl(photo, "z")}
                  srcSet={photoSrcSet(photo)}
                  sizes="(min-width: 700px) min(853px, 59vw), 90vw"
                  alt={photo.title || `Photo taken ${takenLabel(photo.taken)}`}
                  loading={index < 2 ? "eager" : "lazy"}
                  decoding="async"
                />
              </a>
            </li>
          ))}
        </ol>
      )}
      <p className="photos-more">
        <a href={more} target="_blank" rel="noreferrer" className="btn">
          More on Flickr
        </a>
      </p>
    </>
  );
}
