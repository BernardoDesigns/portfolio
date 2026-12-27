"use client";

import { useEffect, useLayoutEffect, useRef, useState, type DragEvent, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import { Picture } from "@/components/blocks/Picture";
import { ProgressLine } from "@/components/editor/ProgressLine";
import { CrossGlyph, ErrorGlyph, HandleGlyph, UpGlyph } from "@/components/icons";
import { rollSizes } from "@/components/PhotoRoll";
import { PHOTO_ALT_MAX, PHOTOS_MAX, PHOTOS_SLUG, type RollPhoto } from "../content/photo-roll";
import { sendBatch } from "../puck/batch";
import { useUpload } from "../puck/uploads";
import { useHomeEdit } from "./home-editing";

/** The roll's uploads report under this name (lib/puck/uploads). */
const OWNER = "photography-roll";
const IMAGE_TYPES = "image/jpeg,image/png,image/webp,image/avif,image/gif";
const carriesFiles = (event: DragEvent) => [...event.dataTransfer.types].includes("Files");
/** While a photo is carried, the page scrolls when the pointer is this near the window's top or bottom, this fast at most (px a frame). */
const EDGE = 96;
const SPEED = 18;

/** The photo under a point, by its place on the roll, or null off the roll. */
export function photoAt(list: Element | null, x: number, y: number): number | null {
  if (!list) return null;
  const row = list.ownerDocument.elementFromPoint(x, y)?.closest("li");
  const at = row && row.parentElement === list ? [...list.children].indexOf(row) : -1;
  return at < 0 ? null : at;
}

/** How far to scroll this frame for a pointer at `y` in a window `tall`: faster the nearer the edge, nothing in between. */
export function edgeScroll(y: number, tall: number): number {
  if (y < EDGE) return -Math.ceil((SPEED * (EDGE - Math.max(0, y))) / EDGE);
  if (y > tall - EDGE) return Math.ceil((SPEED * (Math.min(tall, y) - (tall - EDGE))) / EDGE);
  return 0;
}

/**
 * The photography page's own photos in edit mode (Bernardo, Dec 26, 2026: "batch drag and drop upload"). A drop strip
 * sits on top of the roll: any number of photos let go on it, or chosen, upload one after another and land first on
 * the roll, in the order of their names as given. Each photo wears a grip that moves it (dragged onto another photo,
 * or with the Up and Down arrow keys), an arrow that sends it to the top of the roll, and an x that removes it, which
 * asks first. The grip follows the pointer itself (Bernardo, Dec 27, 2026: the browser's own drag and drop never
 * moved a photo for him), and the page scrolls when a carried photo nears the window's top or bottom, so one can
 * travel the whole roll. Under each, what it shows, in words.
 * Every change saves into the page's draft, and nothing reaches visitors until Publish. All the photos are here on one
 * page: the public page turns them twelve at a time.
 *
 * `children`: what the page shows while it has no photos of its own, the Flickr feed.
 */
export function PhotoRollEditor({ initial, span, children }: { initial: RollPhoto[] | undefined; span: number; children: ReactNode }) {
  const edit = useHomeEdit();
  const [photos, setPhotos] = useState(initial);
  const now = useRef(initial);
  const [over, setOver] = useState(false);
  const [held, setHeld] = useState<number | null>(null);
  const [onto, setOnto] = useState<number | null>(null);
  const carry = useRef<{ from: number; onto: number | null; x: number; y: number; frame: number } | null>(null);
  const [asking, setAsking] = useState<string | null>(null);
  const [problems, setProblems] = useState<string[]>([]);
  const uploading = useUpload(OWNER);
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLOListElement>(null);
  const live = useRef(true);
  useEffect(() => () => void (live.current = false), []);

  /** Shows the roll as changed and saves it. One that isn't kept goes back to what it was. */
  const keep = async (next: RollPhoto[]) => {
    const before = now.current;
    now.current = next;
    setPhotos(next);
    if ((await edit({ photography: { photos: next } })) !== null || !live.current) return;
    now.current = before;
    setPhotos(before);
  };

  const add = async (files: File[]) => {
    if (!files.length) return;
    setProblems([]);
    let landed = 0;
    const lines = await sendBatch(OWNER, PHOTOS_SLUG, files, PHOTOS_MAX - (now.current?.length ?? 0), ({ src, alt, width, height, name }) => {
      const roll = now.current ?? [];
      // The same file twice is one photo.
      if (roll.some((photo) => photo.src === src)) return;
      // A file named as a photo already on the roll is that photo again, done better (Bernardo, Dec 27, 2026: the small
      // ones, upscaled): it takes the old one's place and keeps its words.
      const old = name ? roll.findIndex((photo) => photo.name === name) : -1;
      if (old !== -1) return void keep(roll.map((photo, index) => (index === old ? { src, alt: photo.alt || alt, width, height, name } : photo)));
      // First on the roll, the batch in the order it was given.
      void keep([...roll.slice(0, landed), { src, alt, width, height, ...(name ? { name } : {}) }, ...roll.slice(landed)]);
      landed += 1;
    });
    if (live.current) setProblems(lines);
  };

  const move = (from: number, to: number, follow = true) => {
    const roll = now.current ?? [];
    if (to < 0 || to >= roll.length || to === from) return;
    const next = [...roll];
    next.splice(to, 0, ...next.splice(from, 1));
    void keep(next);
    // The grip follows its photo, so Up and Down keep working.
    if (follow) requestAnimationFrame(() => list.current?.querySelectorAll<HTMLElement>(".editor-roll-grip")[to]?.focus());
  };

  /**
   * Send to top takes the photo and leaves the person where they are (Bernardo, Dec 27, 2026: "the user does not travel
   * with the image so they can continue promoting images"). No focus follows the photo, and the page is held: the photo
   * after it is kept where it stood in the window, or, for the last photo, the page keeps its scroll.
   */
  const stay = useRef<{ src: string | null; top: number } | null>(null);
  const sendToTop = (src: string) => {
    const roll = now.current ?? [];
    const from = roll.findIndex((each) => each.src === src);
    if (from < 1) return;
    const after = roll[from + 1];
    const row = after ? list.current?.children[from + 1] : null;
    stay.current = row ? { src: after.src, top: row.getBoundingClientRect().top } : { src: null, top: window.scrollY };
    move(from, 0, false);
  };
  useLayoutEffect(() => {
    const held = stay.current;
    stay.current = null;
    if (!held) return;
    const at = held.src === null ? -1 : (photos ?? []).findIndex((each) => each.src === held.src);
    const row = at < 0 ? null : list.current?.children[at];
    if (row) window.scrollBy({ top: row.getBoundingClientRect().top - held.top, behavior: "instant" });
    else if (held.src === null) window.scrollTo({ top: held.top, behavior: "instant" });
  }, [photos]);

  /** Where the carried photo would land: the photo under the pointer, unless that is itself. */
  const aim = () => {
    const c = carry.current;
    if (!c) return;
    const at = photoAt(list.current, c.x, c.y);
    c.onto = at === c.from ? null : at;
    setOnto(c.onto);
  };
  const drop = (land: boolean) => {
    const c = carry.current;
    if (!c) return;
    cancelAnimationFrame(c.frame);
    carry.current = null;
    setHeld(null);
    setOnto(null);
    if (land && c.onto !== null) move(c.from, c.onto);
  };
  const lift = (event: ReactPointerEvent<HTMLButtonElement>, index: number) => {
    if (event.button !== 0 || carry.current) return;
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {}
    const c = { from: index, onto: null, x: event.clientX, y: event.clientY, frame: 0 };
    carry.current = c;
    setHeld(index);
    // Near the window's top or bottom the page scrolls under the carried photo, and what it is over is read again.
    const tick = () => {
      const by = edgeScroll(c.y, window.innerHeight);
      if (by) {
        window.scrollBy(0, by);
        aim();
      }
      c.frame = requestAnimationFrame(tick);
    };
    c.frame = requestAnimationFrame(tick);
  };
  useEffect(() => () => cancelAnimationFrame(carry.current?.frame ?? 0), []);

  const nameOf = (photo: RollPhoto, index: number) => photo.name || `photo ${index + 1}`;
  const full = (photos?.length ?? 0) >= PHOTOS_MAX;
  return (
    <div className="editor-roll" data-own={photos === undefined ? undefined : ""}>
      <div
        className="editor-roll-strip"
        data-over={over ? "" : undefined}
        onDragOver={(event) => {
          if (!carriesFiles(event)) return;
          event.preventDefault();
          event.dataTransfer.dropEffect = "copy";
          setOver(true);
        }}
        onDragLeave={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setOver(false);
        }}
        onDrop={(event) => {
          if (!carriesFiles(event)) return;
          event.preventDefault();
          setOver(false);
          void add([...event.dataTransfer.files]);
        }}
      >
        <p>
          Drop photos here, or{" "}
          <button type="button" className="editor-btn" disabled={full} onClick={() => input.current?.click()}>
            choose files
          </button>
        </p>
        <input
          ref={input}
          type="file"
          multiple
          hidden
          accept={IMAGE_TYPES}
          aria-label="Choose photos for the roll"
          onChange={(event) => {
            const files = [...(event.currentTarget.files ?? [])];
            event.currentTarget.value = "";
            void add(files);
          }}
        />
        {uploading ? <ProgressLine value={uploading.value} /> : null}
        <p role="status" className="editor-roll-status">
          {uploading
            ? `${uploading.words}…`
            : full
              ? `The roll holds ${PHOTOS_MAX} photos. Remove one to add another.`
              : photos === undefined
                ? "The page shows your Flickr photos until you add one of your own."
                : `${photos.length} ${photos.length === 1 ? "photo" : "photos"}. New ones land first.`}
        </p>
        {problems.length ? (
          <div className="editor-roll-problems" role="alert">
            <ErrorGlyph />
            <ul>
              {problems.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
            <button type="button" className="editor-btn" onClick={() => setProblems([])}>
              OK
            </button>
          </div>
        ) : null}
      </div>
      {photos === undefined ? (
        children
      ) : photos.length === 0 ? (
        <p className="photos-none">No photos on the roll right now.</p>
      ) : (
        <ol ref={list} className="photos">
          {photos.map((photo, index) => (
            <li
              key={photo.src}
              data-held={held === index ? "" : undefined}
              data-onto={onto === index ? "" : undefined}
            >
              <div style={{ aspectRatio: `${photo.width} / ${photo.height}` }}>
                <Picture src={photo.src} alt={photo.alt} width={photo.width} height={photo.height} sizes={rollSizes(span)} />
              </div>
              <div className="editor-roll-tools editor-surface">
                {asking === photo.src ? (
                  <>
                    <span>Remove this photo?</span>
                    <button type="button" className="editor-btn" autoFocus onClick={() => setAsking(null)}>
                      Keep it
                    </button>
                    <button
                      type="button"
                      className="editor-btn"
                      onClick={() => {
                        setAsking(null);
                        void keep((now.current ?? []).filter((each) => each.src !== photo.src));
                      }}
                    >
                      Remove
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      className="editor-roll-grip"
                      aria-label={`Move photo ${index + 1} of ${photos.length}, ${nameOf(photo, index)}. Up and Down arrow keys move it.`}
                      onPointerDown={(event) => lift(event, index)}
                      onPointerMove={(event) => {
                        if (!carry.current) return;
                        [carry.current.x, carry.current.y] = [event.clientX, event.clientY];
                        aim();
                      }}
                      onPointerUp={() => drop(true)}
                      onPointerCancel={() => drop(false)}
                      onLostPointerCapture={() => drop(false)}
                      onKeyDown={(event) => {
                        if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
                        event.preventDefault();
                        move(index, index + (event.key === "ArrowUp" ? -1 : 1));
                      }}
                    >
                      <HandleGlyph />
                    </button>
                    <span className="editor-roll-place">
                      {index + 1} / {photos.length}
                    </span>
                    {index > 0 ? (
                      <button
                        type="button"
                        className="editor-btn editor-roll-top"
                        title="Send to top"
                        aria-label={`Send ${nameOf(photo, index)} to top`}
                        onClick={() => sendToTop(photo.src)}
                      >
                        <UpGlyph />
                      </button>
                    ) : null}
                    <button type="button" className="editor-btn" aria-label={`Remove ${nameOf(photo, index)}`} onClick={() => setAsking(photo.src)}>
                      <CrossGlyph />
                    </button>
                  </>
                )}
              </div>
              <input
                type="text"
                className="editor-roll-alt"
                maxLength={PHOTO_ALT_MAX}
                aria-label={`What photo ${index + 1} shows (optional)`}
                placeholder="What this photo shows (optional)"
                defaultValue={photo.alt}
                onBlur={(event) => {
                  const alt = event.currentTarget.value.replace(/\s+/g, " ").trim();
                  if (alt !== photo.alt) void keep((now.current ?? []).map((each) => (each.src === photo.src ? { ...each, alt } : each)));
                }}
                onKeyDown={(event) => event.key === "Enter" && event.currentTarget.blur()}
              />
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
