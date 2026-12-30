"use client";

import { useEffect, useId, useRef, type ChangeEvent, type HTMLAttributes, type ReactNode } from "react";
import { ProgressLine } from "../../components/editor/ProgressLine";
import { CrossGlyph, ErrorGlyph } from "../../components/icons";
import { srcSets } from "../media/names";
import { IMAGE_ACCEPT, useImagePick, type ImageRef, type Picked } from "./media-fields";

/** The name a row shows for its image: the file's own name, or the last part of where it is stored. */
export const imageName = (image: ImageRef) => image.name || image.src.split("/").pop() || "image";

/** The smallest copy of an image, for a row's small picture: an upload's narrowest copy (an animation's still), or the file itself. */
export function smallCopy(image: ImageRef): string {
  const sets = srcSets(image.src, image.width);
  if (!sets) return image.src;
  return sets.still ?? (sets.webp.split(", ")[0].split(" ")[0] || image.src);
}

type RowProps = {
  /** The image in this seat. Empty (no `src`), the row offers Choose file. */
  value?: ImageRef;
  onChange: (next: ImageRef) => void;
  /** Takes the image out. The row cancels an upload under way first. */
  onRemove: () => void;
  /** What the seat is, said before the name: "Before", "After", "Poster". A slide has none. */
  seat?: string;
  /** How a label names this image: "image 2", "the before image". */
  what: string;
  /** The grip that carries the row, where order matters. */
  grip?: ReactNode;
  open: boolean;
  onToggle: () => void;
  /** A file chosen elsewhere (the bar's Replace image). */
  picked?: Picked;
  /** Publish refuses the block without this image: the empty seat says so. */
  needed?: boolean;
  /** The list item's own handlers (a slide's drop target) and marks. */
  item?: HTMLAttributes<HTMLLIElement> & { [name: `data-${string}`]: string | undefined };
};

/**
 * One image in a block's settings (Bernardo, Dec 30, 2026: option 2, "Row Opens"), the same in every block that holds one:
 * a small picture, its name and a plain x. Pressing the name opens the row: Replace file with the file's size, and its alt
 * text. An empty seat has no name to press: it is open only where its owner opens it (the bar's Alt text), with the alt text alone. With no image the row says so and offers Choose file. An upload belongs to the row, so it lands whether the row is
 * open or closed, and the row's own line shows how far it has come.
 */
export function ImageRow({ value, onChange, onRemove, seat, what, grip, open, onToggle, picked, needed, item }: RowProps) {
  const id = useId();
  const row = useRef<HTMLLIElement>(null);
  const { image, pick, cancel, note, sent, failed } = useImagePick({ value, onChange, picked });
  const has = Boolean(image.src);
  const busy = sent !== undefined;
  const name = has ? imageName(image) : "No image";
  const shown = seat ? `${seat} · ${name}` : name;
  // An upload on its way, why one failed, or that one landed ("Uploaded, 1200 × 800."); with none of those, what Publish asks.
  const status = note || (!has && needed ? "Publish asks for this image." : "");
  // A first file landing swaps Choose file for the row's name. Focus that stood on Choose file goes to the name, so the
  // keyboard stays in the menu (its Escape included).
  const inside = useRef(false);
  useEffect(() => {
    if (has && inside.current && (!document.activeElement || document.activeElement === document.body)) row.current?.querySelector<HTMLElement>(".editor-row-open")?.focus();
  }, [has]);

  const choose = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = "";
    void pick(file);
  };
  const remove = () => {
    cancel();
    onRemove();
    // A seat that stays (Before, Poster, the Image block's own) keeps focus, on its Choose file.
    requestAnimationFrame(() => row.current?.querySelector<HTMLElement>('input[type="file"]')?.focus());
  };

  return (
    <li
      ref={row}
      {...item}
      data-open={open ? "" : undefined}
      data-empty={has ? undefined : ""}
      onFocus={() => (inside.current = true)}
      // Focus that moves somewhere else has left. Focus that goes nowhere (its element was taken away) has not.
      onBlur={(event) => event.relatedTarget && !event.currentTarget.contains(event.relatedTarget) && (inside.current = false)}
    >
      <div className="editor-slide-row editor-image-row">
        {grip}
        {has ? (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element -- the editor's own small picture, from a copy already made */}
            <img className="editor-row-thumb" src={smallCopy(image)} alt="" loading="lazy" decoding="async" />
            <button type="button" className="editor-row-open" aria-expanded={open} aria-controls={open ? `${id}-more` : undefined} onClick={onToggle}>
              <span id={`${id}-name`} className="editor-file-name">
                {shown}
              </span>
              {/* Open or closed, for the eye: aria-expanded says it to a screen reader, so the mark stays out of the name. */}
              <span className="editor-row-mark" aria-hidden="true" />
            </button>
            <button type="button" className="editor-row-x" aria-label={`Remove ${imageName(image)}`} onClick={remove}>
              <CrossGlyph />
            </button>
          </>
        ) : (
          <>
            <span id={`${id}-name`} className="editor-file-name">
              {shown}
            </span>
            <label className="editor-row-pick">
              <span className="editor-file-action">Choose file</span>
              <input type="file" accept={IMAGE_ACCEPT} data-field="replace" aria-label={`Choose file for ${what}`} onChange={choose} />
            </label>
          </>
        )}
        {/* A file on its way: the row's own line, open or closed. The status under it says the same in words. */}
        {busy && <ProgressLine value={sent} />}
      </div>
      {/* Open with no image yet (the bar's Alt text on a new block, or a first file on its way): the alt text alone. */}
      {open ? (
        <div id={`${id}-more`} className="editor-row-more">
          {has ? (
            <div className="editor-field editor-file">
              <div className="editor-file-row">
                <span id={`${id}-action`} className="editor-file-action">
                  Replace file
                </span>
                <span id={`${id}-size`} className="editor-file-name">
                  {image.width} × {image.height}
                </span>
                <input type="file" accept={IMAGE_ACCEPT} data-field="replace" aria-labelledby={`${id}-action ${id}-name`} aria-describedby={`${id}-size`} onChange={choose} />
              </div>
            </div>
          ) : null}
          <input
            type="text"
            data-field="alt"
            aria-label={`Alt text for ${what} (optional)`}
            placeholder="Alt text (optional): what the image shows"
            value={image.alt}
            onChange={(event) => onChange({ ...image, alt: event.target.value })}
          />
        </div>
      ) : null}
      {/* Always there, so a screen reader hears it arrive: an upload on its way, why one failed, or what Publish asks. */}
      <div className="editor-file editor-row-status">
        <p role="status" data-error={failed ? "" : undefined}>
          {failed ? <ErrorGlyph /> : null}
          {status}
        </p>
      </div>
    </li>
  );
}
