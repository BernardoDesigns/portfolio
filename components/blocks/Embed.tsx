import type { CSSProperties } from "react";
import type { Placement } from "../../lib/content/layout";
import { EmbedFrame } from "./EmbedFrame";
import { EmptySlot } from "./EmptySlot";
import { MakeRun } from "./MakeRun";
import { Picture, sizesFor, zoomOf } from "./Picture";
import { OpenGlyph } from "../icons";

type Props = {
  src: string;
  title: string;
  aspect: number;
  caption?: string;
  placement?: Placement;
  /**
   * A Figma Make project waits behind a card, so nothing plays on its own while people scroll. "run": a published
   * figma.site address, which a press runs in place. "open": a Make file, which Figma lets no other site frame, so it
   * opens in a new tab. Left out, `src` is framed as it is.
   */
  card?: "run" | "open";
  /** The card's still, cropped to the box. */
  poster?: { src: string; alt: string; width: number; height: number };
};

/**
 * A Figma prototype, playable on the page. `src` is the embed.figma.com address made from the pasted link, with
 * scaling=contain: Figma then fits the whole prototype inside the box at any size, so the box can take any shape and
 * nothing is cut off. A Make project (`card`) loads or opens only when a visitor asks. Empty, it is a slot that says what to do, which only the editor ever shows.
 */
export function Embed({ src, title, aspect, caption, placement, card, poster }: Props) {
  const waits = Boolean(src && card);
  if (!src) {
    return (
      <figure className="embed" data-start={placement?.start} data-span={placement?.span}>
        <EmptySlot kind="Figma embed" hint="Paste a Figma link in Settings" shape={aspect} resizes />
        {caption ? <figcaption>{caption}</figcaption> : null}
      </figure>
    );
  }
  return (
    <figure className="embed" data-start={placement?.start} data-span={placement?.span}>
      <div className={waits ? "embed-box video-box" : "embed-box"} data-resize-height="" style={{ "--embed-aspect": aspect } as CSSProperties}>
        {waits ? (
          <>
            {poster ? (
              <Picture src={poster.src} alt={poster.alt} width={poster.width} height={poster.height} sizes={sizesFor(placement?.span ?? 12, zoomOf(poster.width, poster.height, aspect))} />
            ) : null}
            {card === "run" ? (
              // Keyed by its address: a new link in Settings waits behind the poster again.
              <MakeRun key={src} src={src} title={title || "Figma Make project"} />
            ) : (
              <a className="btn" href={src} target="_blank" rel="noreferrer">
                <OpenGlyph />
                Open in Figma Make
              </a>
            )}
          </>
        ) : (
          <EmbedFrame src={src} title={title || "Figma prototype"} />
        )}
      </div>
      {caption ? <figcaption>{caption}</figcaption> : null}
    </figure>
  );
}
