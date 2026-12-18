import type { CSSProperties, ReactNode } from "react";
import type { FlickrPhoto } from "@/lib/flickr/photos";
import { headlineFit } from "./headline-fit";
import { PhotoStream } from "./PhotoStream";
import { SiteFooter } from "./SiteFooter";
import { SiteNav } from "./SiteNav";

/** What the page says and where its photos sit until something else is kept: columns 3 to 10. */
export const PHOTOGRAPHY = { heading: "Photography", sentence: "I notice things.", placement: { start: 3, span: 8 } };

/**
 * The Photography page, shared by the public page and edit mode, so the editor looks like the site. Draw it inside the
 * site layout's `.site`, which frames its main. Imports nothing from the editor, so the public page stays editor-JS-free,
 * and it reads the Flickr module, which is the server's: render it from a server component.
 */
export function PhotographyPage({
  heading = PHOTOGRAPHY.heading,
  sentence = PHOTOGRAPHY.sentence,
  photos,
  more,
  placement = PHOTOGRAPHY.placement,
  editing = false,
  frame,
}: {
  /** Words, drawn as the h1 (blank: the default). In edit mode the whole h1: FitHeadline, class "slab slab-heading", around the field. */
  heading?: ReactNode;
  /** Words, or a field. Null or blank hides the line. */
  sentence?: ReactNode;
  photos: FlickrPhoto[];
  /** The photostream's address, for More on Flickr. */
  more: string;
  /** The photos' columns from 700px, counted in 12. Under that they are full width. */
  placement?: { start: number; span: number };
  /** The photos are no links, and the fields wear the edit line. */
  editing?: boolean;
  /** Edit mode: wraps the photo block, one element, in its block frame, which then holds the columns. */
  frame?: (block: ReactNode) => ReactNode;
}) {
  const block = <PhotoStream photos={photos} span={placement.span} still={editing} />;
  const words = typeof heading === "string" ? heading.trim() || PHOTOGRAPHY.heading : null;
  const line = typeof sentence === "string" ? sentence.trim() && <p>{sentence}</p> : sentence;
  return (
    <>
      <SiteNav editing={editing} />
      <main className="photography" data-editing={editing ? "" : undefined}>
        <header>
          {words === null ? (
            heading
          ) : (
            <h1 className="slab slab-heading" style={{ "--headline-fit": headlineFit(words) } as CSSProperties}>
              {words}
            </h1>
          )}
          {line ? <div className="photography-sentence">{line}</div> : null}
        </header>
        <div className="photo-block">
          {frame ? (
            frame(block)
          ) : (
            <div
              data-start={placement.start}
              data-span={placement.span}
              style={{ "--frame-start": placement.start, "--frame-span": placement.span } as CSSProperties}
            >
              {block}
            </div>
          )}
        </div>
        <p className="photos-more">
          <a href={more} target="_blank" rel="noreferrer" className="btn">
            More on Flickr
          </a>
        </p>
      </main>
      <SiteFooter className="case-foot" />
    </>
  );
}
