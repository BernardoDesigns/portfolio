import type { Ref } from "react";

/** What a Figma file needs to run, and no more: it can open its links in a new tab, never take over this one. */
const SANDBOX = "allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox";

/** Figma, framed. The one place the sandbox is written, for a prototype and a Make site alike. */
export function EmbedFrame({ src, title, ref }: { src: string; title: string; ref?: Ref<HTMLIFrameElement> }) {
  return <iframe src={src} title={title} sandbox={SANDBOX} loading="lazy" allow="fullscreen" allowFullScreen ref={ref} />;
}
