"use client";

import { createContext, useContext, useEffect, useId, useRef, useState } from "react";
import { FileField } from "../../components/editor/FileField";
import type { BlockProps } from "../content/schema";
import { uploadPresigned } from "@vercel/blob/client";
import { MAX_ORIGINAL_BYTES, MAX_UPLOAD_BYTES, ORIGINAL_TYPES, tooBigMessage } from "../media/limits";
import type { editorConfig } from "./config";

/**
 * Upload controls, in the settings popovers. Bare HTML: the site lane styles them. Only the editor's mount (editor.tsx,
 * settings.tsx) imports this file, so none of it reaches the public pages.
 */
type ImageRef = BlockProps<"Image">["image"];
const EMPTY: ImageRef = { src: "", alt: "", width: 1, height: 1 };

/** The case study being edited: uploads are stored under its slug. */
export const MediaSlug = createContext("");
const SIGNED_OUT = "You've been signed out. Sign in again in another tab, then try again here.";

/** How this deployment takes uploads: "blob" on Vercel (straight to the private store), "direct" locally. Asked once. */
let mode: Promise<"blob" | "direct"> | undefined;
function uploadMode() {
  mode ??= fetch("/api/edit/media/upload")
    .then(async (response) => {
      if (!response.ok) throw new Error(`mode ${response.status}`);
      return (await response.json()).mode === "blob" ? ("blob" as const) : ("direct" as const);
    })
    .catch((error: unknown) => {
      // Signed out or offline: ask again next time rather than guess.
      mode = undefined;
      throw error;
    });
  return mode;
}

async function upload(slug: string, file: File): Promise<{ src: string; width: number; height: number; original?: string } | string> {
  const how = await uploadMode().catch(() => null);
  if (!how) return "The upload didn't go through. Check you're signed in, then try again.";
  let response: Response | null;
  if (how === "blob") {
    if (file.size > MAX_ORIGINAL_BYTES) return tooBigMessage(file.size, MAX_ORIGINAL_BYTES);
    const ext = ORIGINAL_TYPES[file.type];
    if (!ext) return "That isn't an image this site takes. Use a JPEG, PNG, WebP or AVIF.";
    // The original goes straight to the private store, past the 4.5 MB cap on a function's request body.
    const original = `originals/${slug}/${crypto.randomUUID()}.${ext}`;
    const sent = await uploadPresigned(original, file, { access: "private", handleUploadUrl: "/api/edit/media/upload", clientPayload: slug, contentType: file.type })
      .then(() => true)
      .catch(() => false);
    if (!sent) return "The upload didn't go through. Check your connection, then try again.";
    response = await fetch("/api/edit/media", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ slug, original }) }).catch(() => null);
  } else {
    if (file.size > MAX_UPLOAD_BYTES) return tooBigMessage(file.size);
    const body = new FormData();
    body.set("slug", slug);
    body.set("file", file);
    response = await fetch("/api/edit/media", { method: "POST", body }).catch(() => null);
  }
  const answer = await response?.json().catch(() => null);
  if (response?.ok && answer?.src) return answer;
  if (response?.status === 401) return SIGNED_OUT;
  if (answer?.error) return answer.error;
  return "The upload didn't go through. Check you're signed in, then try again.";
}

/** A file chosen elsewhere (the bar's Replace image), numbered so the same file chosen twice counts twice. */
export type Picked = { file: File; n: number };
type PickerProps = { value?: ImageRef; onChange: (next: ImageRef) => void; field?: { label?: string }; picked?: Picked };

export function ImagePicker({ value, onChange, field, picked }: PickerProps) {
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
  // Uploaded as if picked here (after this render, so its note isn't set mid-effect). Only one chosen while this field
  // is up: a file from before it opened was already handled.
  const seen = useRef(picked?.n);
  useEffect(() => {
    if (!picked || picked.n === seen.current) return;
    seen.current = picked.n;
    queueMicrotask(() => void pick(picked.file));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [picked?.n]);

  async function pick(file: File | undefined) {
    if (!file) return;
    const mine = ++picks.current;
    setNote("Uploading…");
    const result = await upload(slug, file);
    if (mine !== picks.current) return;
    if (typeof result === "string") return setNote(`Couldn't upload: ${result}`);
    // A new file starts clean: no edit from the old one, and its own original (none when uploaded locally).
    latest.current.onChange({ ...latest.current.image, ...result, original: result.original, edit: undefined, name: file.name.replace(/[\r\n\v\f\x85\p{Zl}\p{Zp}]/gu, " ") });
    setNote(`Uploaded, ${result.width} × ${result.height}.`);
  }

  return (
    <>
      <FileField
        label={label}
        hasFile={Boolean(image.src)}
        fileName={image.src ? image.name || image.src.split("/").pop() : undefined}
        accept="image/jpeg,image/png,image/webp,image/avif"
        onPick={(file) => void pick(file)}
        status={note || (image.src ? `${image.width} × ${image.height}` : undefined)}
        statusIsError={note.startsWith("Couldn't upload")}
        data-field="replace"
      />
      <div className="editor-field">
        <label htmlFor={`${id}-alt`}>Alt text (optional)</label>{" "}
        <input
          id={`${id}-alt`}
          data-field="alt"
          type="text"
          placeholder="What the image shows"
          value={image.alt}
          aria-describedby={`${id}-hint`}
          onChange={(e) => onChange({ ...image, alt: e.target.value })}
        />
        <p id={`${id}-hint`}>Say what the image shows, for someone who can&apos;t see it.</p>
      </div>
    </>
  );
}

type Found = { id: string; hash: string; title: string; width: number; height: number; thumbnail: string } | { error: string };

/** One lookup per link for the session, shared by the field (to show the title) and resolveData (to fill the block). */
const lookups = new Map<string, Promise<Found>>();
function lookup(link: string): Promise<Found> {
  const known = lookups.get(link);
  if (known) return known;
  const found: Promise<Found> = fetch(`/api/edit/vimeo?link=${encodeURIComponent(link)}`)
    .then(async (response) => {
      if (response.status === 401) return { error: SIGNED_OUT };
      return (await response.json().catch(() => null)) ?? { error: "Vimeo didn't answer. Try again in a minute." };
    })
    .catch(() => ({ error: "The lookup didn't go through. Check your connection, then try again." }));
  lookups.set(link, found);
  // A refusal isn't kept: the next try asks again (the server caches it for a minute). A video is also kept under its
  // full link, which is what resolveData asks for after a bare id was typed.
  void found.then((answer) => ("error" in answer ? lookups.delete(link) : lookups.set(canonical(answer), found)));
  return found;
}

const canonical = ({ id, hash }: { id: string; hash: string }) => `https://vimeo.com/${id}${hash ? `/${hash}` : ""}`;

/**
 * The Vimeo link, kept as typed until Enter or leaving the field (no lookup per keystroke). A link is looked up before
 * it's stored: a found one is stored in full (a bare id fails the schema), a refused one stays only in the field, so
 * the block is left as it was. A stored link is only ever read, so selecting a block never changes it.
 */
export function VideoLink({ value = "", onChange }: { value?: string; onChange: (next: string) => void }) {
  const id = useId();
  const [draft, setDraft] = useState<string | null>(null);
  const [note, setNote] = useState<{ link: string; text: string }>();
  const say = (link: string, r: Found) =>
    setNote({ link, text: "error" in r ? `Couldn't use that link: ${r.error}` : `Found: “${r.title}”` });
  const latest = useRef(onChange);
  const commits = useRef(0);
  useEffect(() => void (latest.current = onChange));
  // Puck's onChange writes to whichever block is selected when it's called. A lookup still out when this field goes
  // (another block selected) is dropped, so it can't land on that block.
  useEffect(() => () => void commits.current++, []);
  const show = (link: string) => void lookup(link).then((r) => say(link, r));
  useEffect(() => {
    let live = true;
    void (value && lookup(value).then((r) => live && say(value, r)));
    return () => void (live = false);
  }, [value]);
  async function commit() {
    const link = draft?.trim();
    if (link === undefined) return;
    const mine = ++commits.current; // only the newest commit lands, going back to the stored link included
    if (link === value) return void (setDraft(null), value && show(value));
    setNote({ link, text: "Looking it up…" });
    const r: Found = link ? await lookup(link) : { error: "Paste the video's Vimeo link." };
    if (mine !== commits.current) return;
    if ("error" in r) return say(link, r);
    say(canonical(r), r);
    setDraft((typed) => (typed?.trim() === link ? null : typed)); // text typed since stays
    latest.current(canonical(r));
  }
  const shown = (draft ?? value).trim();
  const status = note?.link === shown ? note.text : draft !== null ? "Press Enter to look it up." : "Looking it up…";
  return (
    <div className="editor-field">
      <label htmlFor={id}>Vimeo link</label>{" "}
      <input
        id={id}
        type="text"
        placeholder="https://vimeo.com/…"
        value={draft ?? value}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={() => void commit()}
        onKeyDown={(e) => e.key === "Enter" && void commit()}
      />
      <p role="status">{shown ? status : "Paste the video's Vimeo link."}</p>
    </div>
  );
}

type VideoData = { props: BlockProps<"Video"> };

/** A new link fills the id, hash, aspect and poster from Vimeo. Not on load: a poster set by hand stays. */
export async function fillVideo(data: VideoData, { changed, trigger }: { changed: { vimeoUrl?: boolean }; trigger: string }) {
  const link = data.props.vimeoUrl;
  if (trigger === "load" || !changed.vimeoUrl || !link) return data;
  const found = await lookup(link);
  if ("error" in found) return data;
  const { id, hash, width, height, thumbnail } = found;
  const props = {
    ...data.props,
    vimeoUrl: canonical(found),
    videoId: id,
    hash,
    aspect: Number((width / height).toFixed(4)),
    poster: { src: thumbnail, width, height },
  };
  return { ...data, props };
}

const imageField = { type: "custom", render: ImagePicker } as const;
const videoLinkField = { type: "custom", render: VideoLink } as const;

/** The editor's config with upload controls on Image and the header cover, and Video filled from its link. */
export function withMediaFields(config: typeof editorConfig): typeof editorConfig {
  const { Image, Video } = config.components;
  return {
    ...config,
    components: {
      ...config.components,
      Image: { ...Image, fields: { ...Image.fields!, image: imageField } },
      Video: { ...Video, fields: { ...Video.fields!, vimeoUrl: videoLinkField }, resolveData: fillVideo },
    },
    root: { ...config.root, fields: { ...config.root!.fields!, cover: { ...imageField, label: "Cover" } } },
  };
}
