"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { BlockProps } from "../../lib/content/schema";
/** The poster's own size sets the shape, so aspect waits for the site lane; vimeoUrl is for the editor. */
type Props = Omit<BlockProps<"Video">, "id" | "vimeoUrl" | "aspect">;

const REDUCE = "(prefers-reduced-motion: reduce)";
const subscribe = (onChange: () => void) => {
  const query = window.matchMedia(REDUCE);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
};
/** The server and the first client render assume reduced motion, so a loop never starts before the query is read. */
const useReducedMotion = () => useSyncExternalStore(subscribe, () => window.matchMedia(REDUCE).matches, () => true);

/** dnt=1 keeps Vimeo from setting cookies or tracking. A loop is Vimeo's background mode: muted, looped, no controls. */
export function playerSrc({ videoId, hash, mode }: Pick<Props, "videoId" | "hash" | "mode">) {
  const params = new URLSearchParams({ dnt: "1", ...(mode === "loop" ? { background: "1" } : { autoplay: "1" }) });
  if (hash) params.set("h", hash);
  return `https://player.vimeo.com/video/${videoId}?${params}`;
}

export function Video({ videoId, hash, mode, poster, caption }: Props) {
  const [playing, setPlaying] = useState(false);
  const reduced = useReducedMotion();
  const live = mode === "loop" ? !reduced : playing;
  const frame = useRef<HTMLIFrameElement>(null);
  // Once, when Play swaps the player in: focus follows the button the click removed, and later renders leave it alone.
  useEffect(() => {
    if (playing) frame.current?.focus();
  }, [playing]);

  const media = live ? (
    <iframe
      src={playerSrc({ videoId, hash, mode })}
      title={caption || "Video"}
      width={poster.width}
      height={poster.height}
      allow="autoplay; fullscreen; picture-in-picture"
      allowFullScreen
      ref={frame}
      // A background loop has no controls, so it's no tab stop.
      tabIndex={mode === "loop" ? -1 : undefined}
    />
  ) : (
    <>
      {/* eslint-disable-next-line @next/next/no-img-element -- next/image adds a style attribute, and this page is bare HTML */}
      <img src={poster.src} alt="" width={poster.width} height={poster.height} loading="lazy" decoding="async" />
      {mode === "player" ? (
        <button type="button" onClick={() => setPlaying(true)}>
          Play video
        </button>
      ) : null}
    </>
  );

  return (
    <figure>
      {media}
      {caption ? <figcaption>{caption}</figcaption> : null}
    </figure>
  );
}
