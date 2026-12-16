import { photoSrcSet, photoUrl, type FlickrPhoto } from "@/lib/flickr/photos";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** A photo's shape decides its columns: tall takes 4, square 6, wide 10 (docs/specs/photography.md). */
export function photoShape({ width, height }: Pick<FlickrPhoto, "width" | "height">): "tall" | "square" | "wide" {
  const ratio = width / height;
  return ratio < 0.9 ? "tall" : ratio <= 1.1 ? "square" : "wide";
}

/** "2026-05-21" as "May 2026", read from the string so no time zone moves the month. */
export const takenLabel = (taken: string) => `${MONTHS[Number(taken.slice(5, 7)) - 1]} ${taken.slice(0, 4)}`;

// What the browser should expect each shape to measure, so it picks the smallest of Flickr's sizes that fills it.
const SIZES = {
  tall: "(min-width: 700px) min(427px, 30vw), 66vw",
  square: "(min-width: 700px) min(640px, 44vw), 90vw",
  wide: "(min-width: 700px) min(1067px, 74vw), 90vw",
};

/**
 * The photostream, one photo per scroll stop, each on the seams by its shape. Tall photos trade sides with each other
 * and so do wide ones, so the stack walks down the wall. A photo opens its Flickr page in a new tab. Its box holds
 * its shape from the first paint, so a slow image never moves the page. No photos: one line that says so.
 */
export function PhotoStream({ photos, more }: { photos: FlickrPhoto[]; more: string }) {
  const seen = { tall: 0, square: 0, wide: 0 };
  return (
    <>
      {photos.length === 0 ? (
        <p className="photos-none">No photos on the roll right now.</p>
      ) : (
        <ol className="photos">
          {photos.map((photo, index) => {
            const shape = photoShape(photo);
            const side = seen[shape]++ % 2 === 0 ? "left" : "right";
            const taken = takenLabel(photo.taken);
            return (
              <li key={photo.id} data-shape={shape} data-side={side} style={{ gridRow: index + 1 }}>
                <figure>
                  <a href={photo.href} target="_blank" rel="noreferrer" style={{ aspectRatio: `${photo.width} / ${photo.height}` }}>
                    {/* eslint-disable-next-line @next/next/no-img-element -- Flickr already serves every size; srcset picks one with no optimizer in between */}
                    <img
                      src={photoUrl(photo, "z")}
                      srcSet={photoSrcSet(photo)}
                      sizes={SIZES[shape]}
                      alt={photo.title || `Photo taken ${taken}`}
                      loading={index < 2 ? "eager" : "lazy"}
                      decoding="async"
                    />
                  </a>
                  <figcaption>
                    <time dateTime={photo.taken.slice(0, 7)}>{taken}</time>
                    {photo.title ? <span>{photo.title}</span> : null}
                  </figcaption>
                </figure>
              </li>
            );
          })}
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
