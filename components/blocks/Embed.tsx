import type { CSSProperties } from "react";
import { isEdge, type Placement } from "../../lib/content/layout";
import { Caption, type CaptionValue } from "./Caption";
import { EmbedFrame } from "./EmbedFrame";
import { EmptySlot } from "./EmptySlot";
import { MakeRun } from "./MakeRun";
import { Picture, sizesFor, zoomOf } from "./Picture";
import { OpenGlyph } from "../icons";
import { isPageLink, pageTall } from "../../lib/content/pages";
import type { Widget } from "../../lib/content/widgets";
import { WidgetFrame } from "./WidgetFrame";

type Props = {
  src: string;
  title: string;
  aspect: number;
  /** On the editor's canvas (`editing`) the field typed in place, there once the block has its link. */
  caption?: CaptionValue;
  editing?: boolean;
  placement?: Placement;
  /**
   * A Figma Make project waits behind a card, so nothing plays on its own while people scroll. "run": a published
   * figma.site address, which a press runs in place. "open": a Make file, which Figma lets no other site frame, so it
   * opens in a new tab. Left out, `src` is framed as it is.
   */
  card?: "run" | "open";
  /** The card's still, cropped to the box. */
  poster?: { src: string; alt: string; width: number; height: number };
  /**
   * A trusted widget (lib/content/widgets.ts) in place of Figma: framed with no box around it, as tall as it says it is.
   * `src`, `aspect`, `card` and `poster` are not used for one.
   */
  widget?: Widget;
};

/**
 * A Figma prototype, playable on the page. `src` is the embed.figma.com address made from the pasted link, with
 * scaling=contain: Figma then fits the whole prototype inside the box at any size, so the box can take any shape and
 * nothing is cut off. A Make project (`card`) loads or opens only when a visitor asks. A widget is not Figma at all: one of
 * Bernardo's own small apps, on the page's ground. Empty, it is a slot that says what to do, which only the editor ever shows.
 */
export function Embed({ src, title, aspect, caption, editing, placement, card, poster, widget }: Props) {
  if (widget) {
    return (
      <figure className="embed" data-start={placement?.start} data-span={placement?.span} data-edge={isEdge(placement) ? "" : undefined}>
        <WidgetFrame widget={widget} title={title || widget.name} />
        <Caption caption={caption} editing={editing} />
      </figure>
    );
  }
  const waits = Boolean(src && card);
  const tall = !waits && isPageLink(src) ? pageTall(aspect, isEdge(placement) ? 12 : (placement?.span ?? 10)) : 0;
  if (!src) {
    return (
      <figure className="embed" data-start={placement?.start} data-span={placement?.span} data-edge={isEdge(placement) ? "" : undefined}>
        <EmptySlot kind="Embed" hint="Paste a link in Settings" shape={aspect} resizes />
        <Caption caption={caption} editing={editing} filled={false} />
      </figure>
    );
  }
  return (
    <figure className="embed" data-start={placement?.start} data-span={placement?.span} data-edge={isEdge(placement) ? "" : undefined}>
      <div
        className={waits ? "embed-box video-box" : "embed-box"}
        data-resize-height=""
        // A plain page keeps its desktop height on a phone (lib/content/pages.ts), on the canvas too. The block's frame
        // has no height to set while it is drawn so, so the phone's box is never stored as the one shape.
        data-phone-tall={tall ? "" : undefined}
        style={tall ? ({ "--embed-aspect": aspect, "--embed-tall": `${tall}px` } as CSSProperties) : ({ "--embed-aspect": aspect } as CSSProperties)}
      >
        {waits ? (
          <>
            {poster ? (
              <Picture src={poster.src} alt={poster.alt} width={poster.width} height={poster.height} sizes={sizesFor(placement?.span ?? 12, zoomOf(poster.width, poster.height, aspect), isEdge(placement))} />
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
      <Caption caption={caption} editing={editing} />
    </figure>
  );
}
