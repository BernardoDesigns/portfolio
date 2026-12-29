import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import type { FlickrPhoto } from "@/lib/flickr/photos";
import { BackToTop } from "./case/BackToTop";
import { headlineFit } from "./headline-fit";
import { ArrowGlyph } from "./icons";
import type { RollPhoto } from "@/lib/content/photo-roll";
import { PhotoRoll, RollPages } from "./PhotoRoll";
import { PhotoStream } from "./PhotoStream";
import { SiteFooter } from "./SiteFooter";
import { SiteNav } from "./SiteNav";

/** What the page says and where its photos sit until something else is kept: columns 3 to 10. */
export const PHOTOGRAPHY = { heading: "Photography", sentence: "I notice things.", placement: { start: 3, span: 8 } };

/** The one row at the page's end: home's index row without a number, since it is no project. */
const WORK_ROW = (
  <>
    <span className="index-title">See selected work</span>
    <span className="index-way">
      <ArrowGlyph />
    </span>
  </>
);

/**
 * The Photography page, shared by the public page and edit mode, so the editor looks like the site. Draw it inside the
 * site layout's `.site`, which frames its main. Imports nothing from the editor, so the public page stays editor-JS-free (the back-to-top dot is the case study's, a small client part),
 * and it reads the Flickr module, which is the server's: render it from a server component. With photos of its own
 * (`roll`) it draws those, a page at a time, and nothing of Flickr.
 * The page's end (Bernardo, Dec 29, 2026): while the whole site is locked there is no work to send a visitor to, so the
 * page ends short: the Top dot parks on the page arrows' line and the footer comes up under it. Unlocked, one row drawn
 * like home's index rows, "See selected work", leads to home's list.
 */
export function PhotographyPage({
  heading = PHOTOGRAPHY.heading,
  sentence = PHOTOGRAPHY.sentence,
  photos,
  more,
  roll,
  stream,
  placement = PHOTOGRAPHY.placement,
  editing = false,
  closed = false,
  frame,
}: {
  /** Words, drawn as the h1 (blank: the default). In edit mode the whole h1: FitHeadline, class "slab slab-heading", around the field. */
  heading?: ReactNode;
  /** Words, or a field. Null or blank hides the line. */
  sentence?: ReactNode;
  /** The Flickr feed, shown only until the page has photos of its own. */
  photos?: FlickrPhoto[];
  /** The photostream's address, for More on Flickr. */
  more?: string;
  /** The page's own photos (lib/content/photo-roll): this page of them, and where it stands among the pages. With it, nothing of Flickr is drawn. */
  roll?: { photos: RollPhoto[]; page: number; pages: number };
  /** Edit mode: the roll as the editor draws it, in place of the photos. One element. */
  stream?: ReactNode;
  /** The photos' columns from 700px, counted in 12. Under that they are full width. */
  placement?: { start: number; span: number };
  /** The photos are no links, and the fields wear the edit line. */
  editing?: boolean;
  /** The whole site is locked and this visitor came in with the password: the bar and the footer keep only the camera, the envelope and the switch. */
  closed?: boolean;
  /** Edit mode: wraps the photo block, one element, in its block frame, which then holds the columns. */
  frame?: (block: ReactNode) => ReactNode;
}) {
  const own = roll !== undefined || (stream !== undefined && !more);
  const block = stream ?? (roll ? <PhotoRoll photos={roll.photos} span={placement.span} /> : <PhotoStream photos={photos ?? []} span={placement.span} still={editing} />);
  const words = typeof heading === "string" ? heading.trim() || PHOTOGRAPHY.heading : null;
  const line = typeof sentence === "string" ? sentence.trim() && <p>{sentence}</p> : sentence;
  return (
    <>
      <SiteNav editing={editing} closed={closed} />
      <main className="photography" data-editing={editing ? "" : undefined} data-closed={closed ? "" : undefined}>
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
        {own ? (
          // Its own photos: the pages turn here, and nothing leaves for Flickr.
          <div className="photos-more">{roll ? <RollPages page={roll.page} pages={roll.pages} /> : null}</div>
        ) : (
          <p className="photos-more">
            <a href={more} target="_blank" rel="noreferrer" className="btn">
              More on Flickr
            </a>
          </p>
        )}
        {closed ? null : (
          <nav className="photos-work" aria-label="Selected work">
            <ul className="index-list">
              <li>
                {editing ? (
                  // As in the bar: the editor's links leave the canvas for the editor's own window.
                  <a href="/edit#work" target="_top" className="slab index-row">
                    {WORK_ROW}
                  </a>
                ) : (
                  <Link href="/#work" className="slab index-row">
                    {WORK_ROW}
                  </Link>
                )}
              </li>
            </ul>
          </nav>
        )}
      </main>
      {/* The case study's back-to-top dot, in its band over the footer (Bernardo, Dec 26, 2026). */}
      <BackToTop header=".photography > header" />
      <SiteFooter className="case-foot" closed={closed} />
    </>
  );
}
