"use client";

import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode, type Ref } from "react";
import type { BlockProps } from "../../lib/content/schema";
import { browserSignals, createLoop, type Loop, type LoopState } from "./loop-playback";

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

const VIMEO = "https://player.vimeo.com";

/** dnt=1 keeps Vimeo from setting cookies or tracking. A loop is Vimeo's background mode: muted, looped, no controls. */
export function playerSrc({ videoId, hash, mode }: Pick<Props, "videoId" | "hash" | "mode">) {
  const params = new URLSearchParams({ dnt: "1", ...(mode === "loop" ? { background: "1" } : { autoplay: "1" }) });
  if (hash) params.set("h", hash);
  return `${VIMEO}/video/${videoId}?${params}`;
}

type FrameProps = Props & { frameRef: Ref<HTMLIFrameElement>; onLoad?: () => void };

function Frame({ videoId, hash, mode, poster, caption, frameRef, onLoad }: FrameProps) {
  return (
    <iframe
      src={playerSrc({ videoId, hash, mode })}
      title={caption || "Video"}
      width={poster.width}
      height={poster.height}
      allow="autoplay; fullscreen; picture-in-picture"
      allowFullScreen
      ref={frameRef}
      onLoad={onLoad}
      // A background loop has no controls of its own (the toggle is outside it), so it's no tab stop.
      tabIndex={mode === "loop" ? -1 : undefined}
    />
  );
}

function Poster({ poster }: Pick<Props, "poster">) {
  // eslint-disable-next-line @next/next/no-img-element -- next/image adds a style attribute, and this page is bare HTML
  return <img src={poster.src} alt="" width={poster.width} height={poster.height} loading="lazy" decoding="async" />;
}

function Figure({ caption, children, figureRef }: { caption?: string; children: ReactNode; figureRef?: Ref<HTMLElement> }) {
  return (
    <figure ref={figureRef}>
      {children}
      {caption ? <figcaption>{caption}</figcaption> : null}
    </figure>
  );
}

function PlayerVideo(props: Props) {
  const [playing, setPlaying] = useState(false);
  const frame = useRef<HTMLIFrameElement>(null);
  // Once, when Play swaps the player in: focus follows the button the click removed, and later renders leave it alone.
  useEffect(() => {
    if (playing) frame.current?.focus();
  }, [playing]);

  return (
    <Figure caption={props.caption}>
      {playing ? (
        <Frame {...props} frameRef={frame} />
      ) : (
        <>
          <Poster poster={props.poster} />
          <button type="button" onClick={() => setPlaying(true)}>
            Play video
          </button>
        </>
      )}
    </Figure>
  );
}

/** A loop's markup for one state. Reduced motion is the poster alone: it never plays, so it gets no toggle. */
export function LoopFigure(
  props: Props & { reduced: boolean; started: boolean; state: LoopState; onToggle?: () => void } & Partial<Pick<FrameProps, "frameRef" | "onLoad">> & {
      figureRef?: Ref<HTMLElement>;
    },
) {
  const { reduced, started, state, onToggle, figureRef, frameRef = null } = props;
  return (
    <Figure caption={props.caption} figureRef={figureRef}>
      {started && !reduced ? <Frame {...props} frameRef={frameRef} /> : <Poster poster={props.poster} />}
      {reduced ? null : (
        // The label says what a press does. No aria-pressed on top: a changing name and a pressed state contradict.
        <button type="button" onClick={onToggle}>
          {state.playing ? "Pause video" : "Play video"}
        </button>
      )}
    </Figure>
  );
}

function LoopVideo(props: Props) {
  const reduced = useReducedMotion();
  const figure = useRef<HTMLElement>(null);
  const frame = useRef<HTMLIFrameElement>(null);
  const [started, setStarted] = useState(false);
  const [state, setState] = useState<LoopState>({ playing: false, pausedByPerson: false });
  const loop = useRef<Loop | null>(null);
  const wanted = useRef(false);

  // The first play() mounts the iframe, which starts by itself (background mode). After that, Vimeo's postMessage API.
  const send = (method: "play" | "pause") => frame.current?.contentWindow?.postMessage(JSON.stringify({ method }), VIMEO);

  // The loop exists only while motion is allowed, so under reduced motion nothing can ever call play().
  useEffect(() => {
    if (reduced || !figure.current) return;
    const current = createLoop(
      {
        play: () => {
          wanted.current = true;
          setStarted(true);
          send("play");
        },
        pause: () => {
          wanted.current = false;
          send("pause");
        },
      },
      browserSignals(),
    );
    loop.current = current;
    const unsubscribe = current.subscribe(() => setState(current.getState()));
    const stop = current.start(figure.current);
    return () => {
      stop();
      unsubscribe();
      loop.current = null;
    };
  }, [reduced]);

  return (
    <LoopFigure
      {...props}
      reduced={reduced}
      started={started}
      state={state}
      onToggle={() => loop.current?.toggle()}
      figureRef={figure}
      frameRef={frame}
      // A pause that came while the player was still loading.
      onLoad={() => send(wanted.current ? "play" : "pause")}
    />
  );
}

export function Video(props: Props) {
  return props.mode === "loop" ? <LoopVideo {...props} /> : <PlayerVideo {...props} />;
}
