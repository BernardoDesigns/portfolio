"use client";

import { useEffect, useRef, useState, type DragEvent, type ReactNode } from "react";
import { Picture } from "@/components/blocks/Picture";
import { ProgressLine } from "@/components/editor/ProgressLine";
import { CrossGlyph, ErrorGlyph, HandleGlyph } from "@/components/icons";
import { rollSizes } from "@/components/PhotoRoll";
import { PHOTO_ALT_MAX, PHOTOS_MAX, PHOTOS_SLUG, type RollPhoto } from "../content/photo-roll";
import { sendBatch } from "../puck/batch";
import { useUpload } from "../puck/uploads";
import { useHomeEdit } from "./home-editing";

/** The roll's uploads report under this name (lib/puck/uploads). */
const OWNER = "photography-roll";
const IMAGE_TYPES = "image/jpeg,image/png,image/webp,image/avif,image/gif";
const carriesFiles = (event: DragEvent) => [...event.dataTransfer.types].includes("Files");

/**
 * The photography page's own photos in edit mode (Bernardo, Dec 26, 2026: "batch drag and drop upload"). A drop strip
 * sits on top of the roll: any number of photos let go on it, or chosen, upload one after another and land first on
 * the roll, in the order of their names as given. Each photo wears a grip that moves it (dragged onto another photo,
 * or with the Up and Down arrow keys) and an x that removes it, which asks first. Under each, what it shows, in words.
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
      // First on the roll, the batch in the order it was given.
      void keep([...roll.slice(0, landed), { src, alt, width, height, ...(name ? { name } : {}) }, ...roll.slice(landed)]);
      landed += 1;
    });
    if (live.current) setProblems(lines);
  };

  const move = (from: number, to: number) => {
    const roll = now.current ?? [];
    if (to < 0 || to >= roll.length || to === from) return;
    const next = [...roll];
    next.splice(to, 0, ...next.splice(from, 1));
    void keep(next);
    // The grip follows its photo, so Up and Down keep working.
    requestAnimationFrame(() => list.current?.querySelectorAll<HTMLElement>(".editor-roll-grip")[to]?.focus());
  };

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
              onDragOver={(event) => held !== null && event.preventDefault()}
              onDrop={(event) => {
                if (held === null) return;
                event.preventDefault();
                move(held, index);
                setHeld(null);
              }}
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
                      draggable
                      aria-label={`Move photo ${index + 1} of ${photos.length}, ${nameOf(photo, index)}. Up and Down arrow keys move it.`}
                      onDragStart={(event) => {
                        event.dataTransfer.effectAllowed = "move";
                        event.dataTransfer.setData("text/plain", String(index));
                        setHeld(index);
                      }}
                      onDragEnd={() => setHeld(null)}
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
