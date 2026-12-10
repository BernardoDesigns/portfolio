"use client";

import { createContext, useContext, useId, useState } from "react";
import type { BlockProps } from "../content/schema";
import type { editorConfig } from "./config";

/**
 * Upload controls for the editor's side panel. Bare HTML: the site lane styles them. Only editor.tsx imports this
 * file, so none of it reaches the public pages.
 */
type ImageRef = BlockProps<"Image">["image"];
const EMPTY: ImageRef = { src: "", alt: "", width: 1, height: 1 };
const MAX_MB = 8;

/** The case study being edited: uploads are stored under its slug. */
export const MediaSlug = createContext("");

async function upload(slug: string, file: File): Promise<{ src: string; width: number; height: number } | string> {
  if (file.size > MAX_MB * 1024 * 1024) return `That file is ${(file.size / 1024 / 1024).toFixed(1)} MB. Images can be up to ${MAX_MB} MB.`;
  const body = new FormData();
  body.set("slug", slug);
  body.set("file", file);
  const response = await fetch("/api/edit/media", { method: "POST", body }).catch(() => null);
  const answer = await response?.json().catch(() => null);
  if (response?.ok && answer?.src) return answer;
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

  async function pick(file: File | undefined) {
    if (!file) return;
    setNote("Uploading…");
    const result = await upload(slug, file);
    if (typeof result === "string") return setNote(`Couldn't upload: ${result}`);
    onChange({ ...image, ...result });
    setNote(`Uploaded, ${result.width} × ${result.height}.`);
  }

  return (
    <div>
      <label htmlFor={`${id}-file`}>{label}</label>{" "}
      <input id={`${id}-file`} type="file" accept="image/jpeg,image/png,image/webp,image/avif" onChange={(e) => void pick(e.target.files?.[0])} />
      <p role="status">{note || (image.src ? `Current: ${image.src.split("/").pop()}` : "No image yet.")}</p>
      <label htmlFor={`${id}-alt`}>Alt text</label>{" "}
      <input id={`${id}-alt`} type="text" value={image.alt} onChange={(e) => onChange({ ...image, alt: e.target.value })} />
      <p>Say what the image shows, for someone who can&apos;t see it. Needed to publish.</p>
    </div>
  );
}

function GalleryPicker({ value = [], onChange }: { value?: ImageRef[]; onChange: (next: ImageRef[]) => void }) {
  return (
    <div>
      {value.map((image, i) => (
        <fieldset key={i}>
          <legend>Image {i + 1}</legend>
          <ImagePicker value={image} onChange={(next) => onChange(value.map((old, j) => (j === i ? next : old)))} />
          <button type="button" onClick={() => onChange(value.filter((_, j) => j !== i))}>Remove image {i + 1}</button>
        </fieldset>
      ))}
      <button type="button" onClick={() => onChange([...value, EMPTY])}>Add an image</button>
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
