"use client";

import { createContext, useContext, useEffect, useId, useRef, useState } from "react";
import { FileField } from "../../components/editor/FileField";
import type { BlockProps } from "../content/schema";
import { uploadPresigned } from "@vercel/blob/client";
import { ownFile } from "./own-file";
import { MAX_ORIGINAL_BYTES, MAX_UPLOAD_BYTES, ORIGINAL_TYPES, tooBigMessage } from "../media/limits";
import type { editorConfig } from "./config";
import { MAKING, sendingWords, setUpload } from "./uploads";

/**
 * Upload controls, in the settings popovers. Bare HTML: the site lane styles them. Only the editor's mount (editor.tsx,
 * settings.tsx) imports this file, so none of it reaches the public pages.
 */
export type ImageRef = BlockProps<"Image">["image"];
/** An image seat with nothing in it: a removed image leaves this. */
export const EMPTY: ImageRef = { src: "", alt: "", width: 1, height: 1 };
export const IMAGE_ACCEPT = "image/jpeg,image/png,image/webp,image/avif,image/gif";

/** The case study being edited: uploads are stored under its slug. */
export const MediaSlug = createContext("");
/** What an upload here belongs to: the block's id (lib/puck/uploads.ts). The settings set it. */
export const UploadOwner = createContext("");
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

type Sent = { ok: boolean; status: number; answer: { src?: string; width?: number; height?: number; original?: string; error?: string } | null };

/** A POST that reports how much of its body has left, then that all of it has (null: the rest can't be counted). fetch can't say. */
function post(url: string, body: FormData, onSent: (sent: number | null) => void): Promise<Sent | null> {
  return new Promise((resolve) => {
    const request = new XMLHttpRequest();
    request.open("POST", url);
    request.responseType = "text";
    request.upload.onprogress = (event) => event.lengthComputable && onSent(event.total ? event.loaded / event.total : 0);
    request.upload.onload = () => onSent(null);
    request.onerror = request.onabort = request.ontimeout = () => resolve(null);
    request.onload = () => {
      let answer: Sent["answer"] = null;
      try {
        answer = JSON.parse(request.responseText);
      } catch {}
      resolve({ ok: request.status >= 200 && request.status < 300, status: request.status, answer });
    };
    request.send(body);
  });
}

export const SERVER_FAILED = "The site couldn't prepare that image. Try again; if it fails again, the file is more than the site can handle.";

/**
 * `onSent` hears how far the file has come, 0 to 1, while it travels, and null once it has arrived and the server is
 * making its web sizes.
 */
export async function upload(slug: string, file: File, onSent: (sent: number | null) => void = () => {}): Promise<{ src: string; width: number; height: number; original?: string } | string> {
  // From the canvas's window it is not this window's File: see ./own-file.
  file = ownFile(file);
  const how = await uploadMode().catch(() => null);
  if (!how) return "The upload didn't go through. Check you're signed in, then try again.";
  let sent: Sent | null;
  if (how === "blob") {
    if (file.size > MAX_ORIGINAL_BYTES) return tooBigMessage(file.size, MAX_ORIGINAL_BYTES);
    const ext = ORIGINAL_TYPES[file.type];
    if (!ext) return "That isn't an image this site takes. Use a JPEG, PNG, WebP, AVIF or GIF.";
    // The original goes straight to the private store, past the 4.5 MB cap on a function's request body.
    const original = `originals/${slug}/${crypto.randomUUID()}.${ext}`;
    const stored = await uploadPresigned(original, file, {
      access: "private",
      handleUploadUrl: "/api/edit/media/upload",
      clientPayload: slug,
      contentType: file.type,
      onUploadProgress: ({ loaded, total }) => onSent(total ? loaded / total : 0),
    })
      .then(() => true)
      .catch(() => false);
    if (!stored) return "The upload didn't go through. Check your connection, then try again.";
    onSent(null);
    const response = await fetch("/api/edit/media", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ slug, original }) }).catch(() => null);
    sent = response && { ok: response.ok, status: response.status, answer: await response.json().catch(() => null) };
  } else {
    if (file.size > MAX_UPLOAD_BYTES) return tooBigMessage(file.size);
    const body = new FormData();
    body.set("slug", slug);
    body.set("file", file);
    sent = await post("/api/edit/media", body, onSent);
  }
  const answer = sent?.answer;
  if (sent?.ok && answer?.src) return answer as { src: string; width: number; height: number; original?: string };
  if (sent?.status === 401) return SIGNED_OUT;
  if (answer?.error) return answer.error;
  // The file arrived and the server failed on it: nothing to do with being signed in.
  if (sent && sent.status >= 500) return SERVER_FAILED;
  return "The upload didn't go through. Check you're signed in, then try again.";
}

/** A file chosen elsewhere (the bar's Replace image), numbered so the same file chosen twice counts twice. */
export type Picked = { file: File; n: number };
type PickProps = { value?: ImageRef; onChange: (next: ImageRef) => void; picked?: Picked };

/**
 * One image's upload, for a settings row (lib/puck/image-rows.tsx): `pick` sends a file and lands it on the image, `note`
 * says how far it is or why it failed, and `sent` is the upload under way. It lives as long as the row does, open or
 * closed, so an upload started in an open row lands after the row is closed.
 */
export function useImagePick({ value, onChange, picked }: PickProps) {
  const slug = useContext(MediaSlug);
  const id = useId();
  const owner = useContext(UploadOwner);
  const [note, setNote] = useState("");
  // The upload under way: how much of the file has left (0 to 1), null while the server works, and undefined with none.
  const [sent, setSent] = useState<number | null>();
  // The file the last upload landed as.
  const [landed, setLanded] = useState<string>();
  const image = value ?? EMPTY;
  // An upload takes seconds. Its result lands on the value as it is then (alt typed meanwhile stays), and only the
  // newest pick lands at all; none does once the picker is gone (its gallery image was removed).
  const latest = useRef({ image, onChange });
  const picks = useRef(0);
  useEffect(() => void (latest.current = { image, onChange }));
  useEffect(
    () => () => {
      picks.current++;
      setUpload(owner, id);
    },
    [owner, id],
  );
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
    // The image this file is for. If another stands in the row when the file arrives (an Undo put the list back as it
    // was), the file is dropped: it never lands on an image it was not chosen for.
    const meant = latest.current.image.src;
    // The field's row and the block on the page both show how far it has come (lib/puck/uploads.ts).
    const say = (now: number | null) => {
      if (mine !== picks.current) return;
      const words = now === null ? MAKING : sendingWords(now);
      setSent(now);
      setNote(now === null ? `${words}…` : words);
      setUpload(owner, id, { value: now, words });
    };
    say(0);
    const result = await upload(slug, file, say);
    if (mine !== picks.current) return;
    setSent(undefined);
    setUpload(owner, id);
    if (typeof result === "string") return setNote(`Couldn't upload: ${result}`);
    if (latest.current.image.src !== meant) return setNote("");
    setLanded(result.src);
    // A new file starts clean: no edit from the old one, and its own original (none when uploaded locally).
    latest.current.onChange({ ...latest.current.image, ...result, original: result.original, edit: undefined, name: file.name.replace(/[\r\n\v\f\x85\p{Zl}\p{Zp}]/gu, " ") });
    setNote(`Uploaded, ${result.width} × ${result.height}.`);
  }

  /** Drops an upload under way, so it never lands: the image was removed while its new file was on the way. */
  function cancel() {
    picks.current++;
    setSent(undefined);
    setNote("");
    setUpload(owner, id);
  }

  // "Uploaded, …" is about the file that landed: said only while that file is still the row's image.
  const said = note.startsWith("Uploaded") && landed !== image.src ? "" : note;
  return { image, pick, cancel, note: said, sent, failed: note.startsWith("Couldn't upload") };
}

/** Puck's own field for an Image block's image: the file, its upload note and the alt text. The settings use rows instead. */
export function ImagePicker({ value, onChange, field }: PickProps & { field?: { label?: string } }) {
  const id = useId();
  const { image, pick, note, sent, failed } = useImagePick({ value, onChange });
  return (
    <>
      <FileField
        label={field?.label ?? "Image"}
        hasFile={Boolean(image.src)}
        fileName={image.src ? image.name || image.src.split("/").pop() : undefined}
        accept={IMAGE_ACCEPT}
        onPick={(file) => void pick(file)}
        status={note || (image.src ? `${image.width} × ${image.height}` : undefined)}
        statusIsError={failed}
        progress={sent}
        data-field="replace"
      />
      <div className="editor-field">
        <label htmlFor={`${id}-alt`}>Alt text (optional)</label>{" "}
        <input id={`${id}-alt`} data-field="alt" type="text" placeholder="What the image shows" value={image.alt} aria-describedby={`${id}-hint`} onChange={(e) => onChange({ ...image, alt: e.target.value })} />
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

/** The editor's config with upload controls on Image, and Video filled from its link. */
export function withMediaFields(config: typeof editorConfig): typeof editorConfig {
  const { Image, Video } = config.components;
  return {
    ...config,
    components: {
      ...config.components,
      Image: { ...Image, fields: { ...Image.fields!, image: imageField } },
      Video: { ...Video, fields: { ...Video.fields!, vimeoUrl: videoLinkField }, resolveData: fillVideo },
    },
  };
}
