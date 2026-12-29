import { MagnifierGlyph } from "../icons";

/**
 * The magnifier: the one button of a figure whose image opens larger (components/case/Lightbox.tsx). It is in the
 * server's page so that nothing is added to a block after it is drawn, and the stylesheet keeps it out of sight and out
 * of reach until the lightbox is there to answer it (:root[data-zoom]), so without script the block is what it was. A
 * finger sees it in the image's corner, since touch has no hover; a mouse has the pill; the keyboard finds it.
 */
export function ZoomOpen({ label }: { label: string }) {
  return (
    <button type="button" className="zoom-open" aria-label={label}>
      <MagnifierGlyph />
    </button>
  );
}
