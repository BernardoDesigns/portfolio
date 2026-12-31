"use client";

import { useEffect, useRef, useState, useSyncExternalStore, type CSSProperties, type ReactNode, type Ref } from "react";
import type { BlockProps } from "../../lib/content/schema";
import { Button } from "../Button";
import { PauseGlyph, PlayGlyph } from "../icons";
import { Caption, captionWords, type CaptionValue } from "./Caption";
import { EmptySlot, shapeOf } from "./EmptySlot";
import { browserSignals, createLoop, type Loop, type LoopState } from "./loop-playback";
import { Picture, shapeProps, sizesFor, zoomOf } from "./Picture";
import { isEdge } from "../../lib/content/layout";

/**
 * The poster's own size sets the box, unless `shape` (width over height) does. `aspect` is the video's own and stays with
 * the editor, as vimeoUrl does.
 */
type Props = Omit<BlockProps<"Video">, "id" | "vimeoUrl" | "aspect" | "caption"> & { shape?: number; caption?: CaptionValue; editing?: boolean };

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
      title={captionWords(caption) || "Video"}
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

/** The poster stays mounted in every state: its own size sets the box, and the player sits over it. */
function Poster({ poster, placement, shape }: Pick<Props, "poster" | "placement" | "shape">) {
  return <Picture src={poster.src} alt="" width={poster.width} height={poster.height} sizes={sizesFor(placement?.span ?? 12, zoomOf(poster.width, poster.height, shape), isEdge(placement))} />;
}

/** On the facade the button's hit area is the whole box, which the class tells the stylesheet. */
function Figure({ caption, editing, placement, shape, own, children, figureRef, facade }: Pick<Props, "caption" | "editing" | "placement" | "shape"> & { own?: number; children: ReactNode; figureRef?: Ref<HTMLElement>; facade?: boolean }) {
  const shaped = shapeProps(shape);
  // A loop fills the box as its poster does: the stylesheet needs the video's own shape to crop it. A player is never cropped.
  const box = own && shaped.style ? { ...shaped, style: { ...shaped.style, "--own": own } as CSSProperties } : shaped;
  return (
    <figure className="video" ref={figureRef} data-start={placement?.start} data-span={placement?.span} data-edge={isEdge(placement) ? "" : undefined}>
      <div className={facade ? "video-box video-facade" : "video-box"} data-resize-height="" {...box}>{children}</div>
      <Caption caption={caption} editing={editing} />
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
    <Figure caption={props.caption} editing={props.editing} placement={props.placement} shape={props.shape} facade={!playing}>
      <Poster poster={props.poster} placement={props.placement} shape={props.shape} />
      {playing ? (
        <Frame {...props} frameRef={frame} />
      ) : (
        <Button icon={<PlayGlyph />} onClick={() => setPlaying(true)}>
          Play video
        </Button>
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
    <Figure caption={props.caption} editing={props.editing} placement={props.placement} shape={props.shape} own={props.poster.width / props.poster.height} figureRef={figureRef}>
      <Poster poster={props.poster} placement={props.placement} shape={props.shape} />
      {started && !reduced ? <Frame {...props} frameRef={frameRef} /> : null}
      {reduced ? null : (
        // The label says what a press does. No aria-pressed on top: a changing name and a pressed state contradict.
        // On the poster it shows in full. Once the loop has started the button is one square block, playing or paused,
        // so it stays off the video and never changes size under the pointer. The label stays as its name.
        <Button icon={state.playing ? <PauseGlyph /> : <PlayGlyph />} onClick={onToggle} data-compact={started ? "" : undefined}>
          {state.playing ? "Pause video" : "Play video"}
        </Button>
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
  // No video or no poster yet: the slot, and no player around a file that isn't there.
  if (!props.videoId || !props.poster.src) {
    return (
      <figure className="video" data-start={props.placement?.start} data-span={props.placement?.span} data-edge={isEdge(props.placement) ? "" : undefined}>
        <EmptySlot kind="Video" shape={props.shape ?? shapeOf(props.poster)} resizes />
        <Caption caption={props.caption} editing={props.editing} filled={false} />
      </figure>
    );
  }
  return props.mode === "loop" ? <LoopVideo {...props} /> : <PlayerVideo {...props} />;
}
