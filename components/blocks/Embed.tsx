import type { CSSProperties } from "react";
import type { Placement } from "../../lib/content/layout";

type Props = { src: string; title: string; aspect: number; caption?: string; placement?: Placement };

/** What a Figma prototype needs to run, and no more: it can open its links in a new tab, never take over this one. */
const SANDBOX = "allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox";

/**
 * A Figma prototype, playable on the page. `src` is the embed.figma.com address made from the pasted link, with
 * scaling=contain: Figma then fits the whole prototype inside the box at any size, so the box can take any shape and
 * nothing is cut off. Empty, it is a slot that says what to do, which only the editor ever shows.
 */
export function Embed({ src, title, aspect, caption, placement }: Props) {
  return (
    <figure className="embed" data-start={placement?.start} data-span={placement?.span}>
      <div className="embed-box" data-resize-height="" style={{ "--embed-aspect": aspect } as CSSProperties}>
        {src ? (
          <iframe src={src} title={title || "Figma prototype"} sandbox={SANDBOX} loading="lazy" allow="fullscreen" allowFullScreen />
        ) : (
          <p>Paste a Figma link in Settings</p>
        )}
      </div>
      {caption ? <figcaption>{caption}</figcaption> : null}
    </figure>
  );
}
