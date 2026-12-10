"use client";

import { createContext, useContext, useEffect, useId, useRef, useState } from "react";
import type { BlockProps } from "../content/schema";
import { MAX_UPLOAD_BYTES, tooBigMessage } from "../media/limits";
import type { editorConfig } from "./config";

/**
 * Upload controls for the editor's side panel. Bare HTML: the site lane styles them. Only editor.tsx imports this
 * file, so none of it reaches the public pages.
 */
type ImageRef = BlockProps<"Image">["image"];
const EMPTY: ImageRef = { src: "", alt: "", width: 1, height: 1 };

/** The case study being edited: uploads are stored under its slug. */
export const MediaSlug = createContext("");

async function upload(slug: string, file: File): Promise<{ src: string; width: number; height: number } | string> {
  if (file.size > MAX_UPLOAD_BYTES) return tooBigMessage(file.size);
  const body = new FormData();
  body.set("slug", slug);
  body.set("file", file);
  const response = await fetch("/api/edit/media", { method: "POST", body }).catch(() => null);
  const answer = await response?.json().catch(() => null);
  if (response?.ok && answer?.src) return answer;
  if (response?.status === 401) return "You've been signed out. Sign in again in another tab, then try again here.";
  if (answer?.error) return answer.error;
  // Vercel refuses a request body over 4.5 MB before the route runs, with its own non-JSON answer.
  if (response?.status === 413) return "That file is too big for the server to take. Try a smaller export.";
  return "The upload didn't go through. Check you're signed in, then try again.";
}

type PickerProps = { value?: ImageRef; onChange: (next: ImageRef) => void; field?: { label?: string } };

function ImagePicker({ value, onChange, field }: PickerProps) {
  const label = field?.label ?? "Image";
  const slug = useContext(MediaSlug);
  const id = useId();
  const [note, setNote] = useState("");
  const image = value ?? EMPTY;
  // An upload takes seconds. Its result lands on the value as it is then (alt typed meanwhile stays), and only the
  // newest pick lands at all; none does once the picker is gone (its gallery image was removed).
  const latest = useRef({ image, onChange });
  const picks = useRef(0);
  useEffect(() => void (latest.current = { image, onChange }));
  useEffect(() => () => void picks.current++, []);

  async function pick(file: File | undefined) {
    if (!file) return;
    const mine = ++picks.current;
    setNote("Uploading…");
    const result = await upload(slug, file);
    if (mine !== picks.current) return;
    if (typeof result === "string") return setNote(`Couldn't upload: ${result}`);
    latest.current.onChange({ ...latest.current.image, ...result });
    setNote(`Uploaded, ${result.width} × ${result.height}.`);
  }

  return (
    <div>
      <label htmlFor={`${id}-file`}>{label}</label>{" "}
      <input
        id={`${id}-file`}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/avif"
        onChange={(e) => {
          void pick(e.target.files?.[0]);
          e.target.value = ""; // so picking the same file again, after a failure, still counts
        }}
      />
      <p role="status">{note || (image.src ? `Image set, ${image.width} × ${image.height}.` : "No image yet.")}</p>
      <label htmlFor={`${id}-alt`}>Alt text</label>{" "}
      <input
        id={`${id}-alt`}
        type="text"
        value={image.alt}
        aria-required="true"
        aria-describedby={`${id}-hint`}
        onChange={(e) => onChange({ ...image, alt: e.target.value })}
      />
      <p id={`${id}-hint`}>Say what the image shows, for someone who can&apos;t see it. Needed to publish.</p>
    </div>
  );
}

let lastId = 0;
const newId = () => ++lastId;

function GalleryPicker({ value = [], onChange }: { value?: ImageRef[]; onChange: (next: ImageRef[]) => void }) {
  // Each slot keeps its own id, so a picker (its note, focus, an upload in flight) stays with its image: an upload
  // doesn't remount it, and removing one doesn't hand its picker to the next.
  const [ids, setIds] = useState(() => value.map(newId));
  // An undo can change the list from outside: pad or trim to match.
  if (ids.length !== value.length) {
    setIds(ids.length < value.length ? [...ids, ...value.slice(ids.length).map(newId)] : ids.slice(0, value.length));
  }
  const remove = (i: number) => {
    setIds(ids.filter((_, j) => j !== i));
    onChange(value.filter((_, j) => j !== i));
  };
  const add = () => {
    setIds([...ids, newId()]);
    onChange([...value, EMPTY]);
  };
  return (
    <div>
      {value.map((image, i) => (
        <fieldset key={ids[i] ?? `new-${i}`}>
          <legend>Image {i + 1}</legend>
          <ImagePicker value={image} onChange={(next) => onChange(value.map((old, j) => (j === i ? next : old)))} />
          <button type="button" onClick={() => remove(i)}>Remove image {i + 1}</button>
        </fieldset>
      ))}
      <button type="button" onClick={add}>Add an image</button>
    </div>
  );
}

const imageField = { type: "custom", render: ImagePicker } as const;
const galleryField = { type: "custom", render: GalleryPicker } as const;

/** The editor's config with upload controls on Image, Gallery and the header cover. */
export function withMediaFields(config: typeof editorConfig): typeof editorConfig {
  const { Image, Gallery } = config.components;
  return {
    ...config,
    components: {
      ...config.components,
      Image: { ...Image, fields: { ...Image.fields!, image: imageField } },
      Gallery: { ...Gallery, fields: { ...Gallery.fields!, images: galleryField } },
    },
    root: { ...config.root, fields: { ...config.root!.fields!, cover: { ...imageField, label: "Cover" } } },
  };
}
