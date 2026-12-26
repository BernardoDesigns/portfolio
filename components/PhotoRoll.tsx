import Link from "next/link";
import { pageHref, type RollPhoto } from "@/lib/content/photo-roll";
import { Picture } from "./blocks/Picture";
import { ArrowGlyph } from "./icons";

/** The `sizes` of a photo on `span` of the 12 columns: a column is at most 1280 / 12px, and about 7.4vw inside the gutters. */
export const rollSizes = (span: number) => `(min-width: 700px) min(${Math.ceil((span * 1280) / 12)}px, ${Math.ceil(span * 7.4)}vw), 90vw`;

/**
 * One page of the photography page's own photos (Bernardo, Dec 26, 2026): the same one column as the photostream,
 * every photo the same width and never cropped, a set gutter between them. A photo is no link: it no longer leaves for
 * Flickr. Its box holds its shape from the first paint. No photos: one line that says so. Always one element.
 */
export function PhotoRoll({ photos, span }: { photos: RollPhoto[]; span: number }) {
  if (photos.length === 0) return <p className="photos-none">No photos on the roll right now.</p>;
  return (
    <ol className="photos">
      {photos.map((photo, index) => (
        <li key={photo.src}>
          <div style={{ aspectRatio: `${photo.width} / ${photo.height}` }}>
            <Picture src={photo.src} alt={photo.alt} width={photo.width} height={photo.height} sizes={rollSizes(span)} eager={index === 0} />
          </div>
        </li>
      ))}
    </ol>
  );
}

/**
 * The roll's pages, under the set: the slide show's two arrows with the count between them, each arrow a link to a
 * page with an address of its own. At either end the arrow that leads nowhere is not drawn and keeps its room, so the
 * count stays in the middle. One page: nothing.
 */
export function RollPages({ page, pages }: { page: number; pages: number }) {
  if (pages < 2) return null;
  return (
    <nav className="slide-nav roll-pages" aria-label="Pages of photos">
      {page > 1 ? (
        <Link href={pageHref(page - 1)} className="icon-link slide-prev" aria-label="Previous page" rel="prev">
          <ArrowGlyph />
        </Link>
      ) : (
        <span className="roll-end" />
      )}
      <span className="slide-count">
        <span className="sr-only">Page </span>
        {page} <span aria-hidden="true">/</span>
        <span className="sr-only">of</span> {pages}
      </span>
      {page < pages ? (
        <Link href={pageHref(page + 1)} className="icon-link slide-next" aria-label="Next page" rel="next">
          <ArrowGlyph />
        </Link>
      ) : (
        <span className="roll-end" />
      )}
    </nav>
  );
}
