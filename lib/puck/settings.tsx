"use client";

import { createUsePuck, useGetPuck } from "@puckeditor/core";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { SettingsPopover } from "../../components/editor/SettingsPopover";
import type { BlockProps, CaseStudy } from "../content/schema";
import { figmaCard, figmaLinkFrom, isFigmaLink, unframedFigmaProduct } from "../content/figma";
import { isPageLink, pageLinkFrom } from "../content/pages";
import { WIDGET_NAMES, widgetLinkFrom, widgetOf } from "../content/widgets";
import { tagsFromText, tagsProblem, tagsToText } from "../content/tags";
import { isSafeHref } from "../content/urls";
import { BLOCK_NAMES } from "./frames";
import { sameProportions } from "./proportions";
import { fillVideo, ImagePicker, UploadOwner, VideoLink, type Picked } from "./media-fields";
import { HEADER } from "./uploads";

const usePuck = createUsePuck();
type RootProps = CaseStudy["root"]["props"];

const Popover = SettingsPopover;

/**
 * The study's settings, from Page > Settings: what the page itself doesn't show. Each change is a root change, so it saves and
 * undoes like any edit. An empty optional field is left out of the study rather than kept as "", so it never blocks
 * a save or reads as set.
 */
export function StudySettings({ slug, onClose }: { slug: string; onClose: () => void }) {
  const props = usePuck((s) => s.appState.data.root.props) as RootProps;
  const dispatch = usePuck((s) => s.dispatch);
  const set = (change: Partial<RootProps>) => dispatch({ type: "replaceRoot", root: { props: { ...props, ...change } } });
  // Order is typed as text, so "-" or "" on the way to a number holds while typed; only a whole number lands. Not
  // typing, it shows the stored order (an undo included).
  const [typed, setTyped] = useState<string | null>(null);

  return (
    <Popover title="Case study · Settings" onClose={onClose}>
      <label>
        Slug
        {/* Renaming moves the draft, the live page and its media: that's its own piece of work, after this. */}
        <input type="text" value={slug} readOnly aria-describedby="slug-note" />
      </label>
      <p id="slug-note">Set when the study was made. Renaming comes later.</p>
      <label>
        <input type="checkbox" checked={props.hidden ?? false} onChange={(e) => set({ hidden: e.target.checked, offSite: undefined })} />
        Hidden from the work page
      </label>
      <label>
        Order on the work page
        <input
          type="text"
          inputMode="numeric"
          value={typed ?? String(props.order ?? 0)}
          onChange={(e) => {
            setTyped(e.target.value);
            const order = Number(e.target.value);
            if (/^-?\d+$/.test(e.target.value.trim()) && Number.isSafeInteger(order)) set({ order });
          }}
          onBlur={() => setTyped(null)}
        />
      </label>
      <StudyTags value={props.tags} onChange={(tags) => set({ tags })} />
    </Popover>
  );
}

/**
 * The study's tags, typed in one field with commas between them. Only a list that passes the rule lands on the study;
 * one that doesn't stays in the field with the reason in words, and the study keeps the tags it had, so the draft
 * still saves. Emptied, the tags are left out.
 */
function StudyTags({ value, onChange }: { value: string[] | undefined; onChange: (tags: string[] | undefined) => void }) {
  const [typed, setTyped] = useState<string | null>(null);
  const problem = typed === null ? undefined : tagsProblem(tagsFromText(typed));
  return (
    <>
      <label>
        Tags
        <input
          data-field="tags"
          type="text"
          placeholder="AI product, Legal"
          value={typed ?? tagsToText(value)}
          aria-invalid={problem ? true : undefined}
          aria-describedby={problem ? "tags-problem" : "tags-note"}
          onChange={(e) => {
            setTyped(e.target.value);
            const next = tagsFromText(e.target.value);
            if (!tagsProblem(next)) onChange(next.length ? next : undefined);
          }}
          // A good list is stored, so the field can show the study again (an undo included). A bad one stays put.
          onBlur={() => !problem && setTyped(null)}
        />
      </label>
      {problem ? (
        <p id="tags-problem" role="alert">{problem}</p>
      ) : (
        <p id="tags-note">Commas between tags. Studies that share one are offered as more like this.</p>
      )}
    </>
  );
}

/**
 * Where the whole image goes when clicked. Only an address that passes the text link rule lands on the block; one that
 * doesn't stays in the field with the reason in words, and the block keeps the link it had, so the draft still saves.
 * Emptied, the link is left out: the image is no link.
 */
function ImageLink({ value, onChange }: { value: string; onChange: (link: string | undefined) => void }) {
  const [typed, setTyped] = useState<string | null>(null);
  const shown = typed ?? value;
  const bad = shown.trim() !== "" && !isSafeHref(shown.trim());
  return (
    <>
      <label>
        Link
        <input
          data-field="link"
          type="text"
          inputMode="url"
          placeholder="https://example.com or /work/a-study"
          value={shown}
          aria-invalid={bad || undefined}
          aria-describedby={bad ? "image-link-problem" : undefined}
          onChange={(e) => {
            setTyped(e.target.value);
            const next = e.target.value.trim();
            if (next === "" || isSafeHref(next)) onChange(next || undefined);
          }}
          // A good address is stored, so the field can show the block again (an undo included). A bad one stays put.
          onBlur={() => !bad && setTyped(null)}
        />
      </label>
      {bad ? <p id="image-link-problem" role="alert">Use an http or https address, a mailto: address, or a path on this site.</p> : null}
    </>
  );
}

/**
 * An Embed block's link: a Figma link, pasted from Figma's Share, a link to one of the trusted widgets, or any other
 * https page (pages.ts). Checked as it's
 * typed, like an image's link: one the block can't run stays in the field with the reason, and the block keeps the link
 * it had, so the draft still saves. Any page on a widget's own site means that widget (widgetLinkFrom): the block saves
 * the widget's listed address, and the field shows it once the field is left.
 */
function EmbedLink({ value, onChange }: { value: string; onChange: (link: string) => void }) {
  const [typed, setTyped] = useState<string | null>(null);
  const shown = typed ?? value;
  const saved = (link: string) => (isFigmaLink(link) ? link : (widgetLinkFrom(link) ?? pageLinkFrom(link)));
  const bad = shown.trim() !== "" && saved(shown.trim()) === undefined;
  const unframed = bad ? unframedFigmaProduct(shown.trim()) : undefined;
  return (
    <>
      <label>
        Link to embed
        <input
          data-field="url"
          type="text"
          inputMode="url"
          placeholder="https://…"
          value={shown}
          aria-invalid={bad || undefined}
          aria-describedby={bad ? "embed-link-problem" : undefined}
          onChange={(e) => {
            // Embed code pasted from Figma's Share: only its frame's address is kept, and shown, as a link.
            const next = figmaLinkFrom(e.target.value);
            setTyped(next === e.target.value.trim() ? e.target.value : next);
            const link = next === "" ? "" : saved(next);
            if (link !== undefined) onChange(link);
          }}
          onBlur={() => !bad && setTyped(null)}
        />
      </label>
      {bad ? (
        <p id="embed-link-problem" role="alert">
          {unframed
            ? `Figma only shows a ${unframed} file inside another site once it's published. Publish it in Figma, then paste its figma.site link.`
            : `This block can't frame that. Paste an https link: a page of yours, a link from Share in Figma (a prototype, design file, FigJam board, Slides deck or Make file, or a published figma.site link) or one of your widgets (${WIDGET_NAMES.join(", ")}).`}
        </p>
      ) : null}
    </>
  );
}

type Block = { type: keyof typeof BLOCK_NAMES; props: Record<string, unknown> & { id: string } };
/** Which field the bar asked for: image mode's Replace image, Alt text and Caption open this popover there. */
export type FieldAsked = "replace" | "alt" | "caption" | undefined;

/** The kit focuses a popover's first field; the one the bar asked for takes it after. */
function useAsked(asked: FieldAsked, n: number) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!asked) return;
    requestAnimationFrame(() => box.current?.querySelector<HTMLElement>(`[data-field=${asked}]`)?.focus());
  }, [asked, n]);
  return box;
}

/** The cover's file and alt text, from the cover's Replace image and Alt text. A root change, so it saves and undoes. */
export function CoverSettings({ asked, n, picked, onClose }: { asked: FieldAsked; n: number; picked?: Picked; onClose: () => void }) {
  const getPuck = useGetPuck();
  const cover = usePuck((s) => (s.appState.data.root.props as RootProps).cover);
  const dispatch = usePuck((s) => s.dispatch);
  const box = useAsked(asked, n);
  return (
    <div ref={box} style={{ display: "contents" }}>
      <Popover title="Cover" onClose={onClose}>
        {/* An upload lands on the study as it is then: what was typed meanwhile stays. */}
        <UploadOwner value={HEADER}>
        <ImagePicker
          value={cover}
          onChange={(next) => {
            const props: RootProps = { ...(getPuck().appState.data.root.props as RootProps), cover: next };
            dispatch({ type: "replaceRoot", root: { props } });
          }}
          picked={picked}
        />
        </UploadOwner>
      </Popover>
    </div>
  );
}

/**
 * The selected block's settings, from the bar's Settings (block mode) or Alt text and Caption (image mode). A change
 * replaces the block in place, so it saves and undoes like any edit. An emptied optional field is left out.
 */
export function BlockSettings({ asked, n, picked, onClose }: { asked: FieldAsked; n: number; picked?: Picked; onClose: () => void }) {
  const block = usePuck((s) => s.selectedItem) as Block | null;
  const dispatch = usePuck((s) => s.dispatch);
  // Read fresh at the time of the change: a Vimeo answer lands after this render's snapshot.
  const getPuck = useGetPuck();
  // A Vimeo lookup answers later: it lands on the block as it is then.
  const latest = useRef(block);
  useEffect(() => void (latest.current = block));
  const box = useAsked(asked, n);
  if (!block) return null;

  const set = (change: Record<string, unknown>) => {
    const now = latest.current!;
    const at = getPuck().getSelectorForId(now.props.id);
    if (!at) return;
    dispatch({ type: "replace", destinationIndex: at.index, destinationZone: at.zone, data: { ...now, props: { ...now.props, ...change } } });
  };
  const props = block.props;

  let fields: ReactNode = <p>Nothing to set for this block yet.</p>;
  if (block.type === "Video") {
    const video = props as unknown as BlockProps<"Video">;
    fields = (
      <>
        {/* A found link fills the id, hash, size and poster from Vimeo, as the side panel's field did. */}
        <VideoLink
          value={video.vimeoUrl}
          onChange={async (link) => {
            const { props: found } = await fillVideo({ props: { ...video, vimeoUrl: link } }, { changed: { vimeoUrl: true }, trigger: "replace" });
            // Only what the link decides: a change made while it was looked up stays.
            set({ vimeoUrl: found.vimeoUrl, videoId: found.videoId, hash: found.hash, aspect: found.aspect, poster: found.poster });
          }}
        />
        <label>
          <input type="checkbox" checked={video.mode === "loop"} onChange={(e) => set({ mode: e.target.checked ? "loop" : "player" })} />
          Loop quietly (plays on scroll in)
        </label>
      </>
    );
  }
  if (block.type === "Image") {
    const image = props as unknown as BlockProps<"Image">;
    fields = (
      <>
        {/* The file, its upload note and the alt text. An upload keeps the alt and caption typed meanwhile. A file of other
            proportions drops the box shape cut for the old one (the corner points), so it arrives whole. */}
        <ImagePicker value={image.image} onChange={(next) => set(sameProportions(image.image, next) ? { image: next } : { image: next, shape: undefined })} picked={picked} />
        <label>
          Caption
          <input data-field="caption" type="text" placeholder="A short caption" value={image.caption ?? ""} onChange={(e) => set({ caption: e.target.value || undefined })} />
        </label>
        <ImageLink key={image.id} value={image.link ?? ""} onChange={(link) => set({ link })} />
      </>
    );
  }
  if (block.type === "Embed") {
    const embed = props as unknown as BlockProps<"Embed">;
    const make = figmaCard(embed.url);
    const widget = widgetOf(embed.url);
    fields = (
      <>
        <EmbedLink key={embed.id} value={embed.url} onChange={(url) => set({ url })} />
        {/* A Make link shows as a poster card. Only then is there a poster to pick, and a line on what its button does. */}
        {make ? (
          <>
            <p data-field="make-note">
              {make.card === "run"
                ? "Shows your poster with a Run it here button. The project loads on the page when a visitor presses it. On a phone it opens in a new tab."
                : "Figma doesn't run an unpublished Make file on other sites, so this shows your poster with an Open in Figma Make button. To run it on the page, publish it in Make and paste its figma.site link."}
            </p>
            <ImagePicker value={embed.poster} onChange={(poster) => set({ poster })} field={{ label: "Poster image" }} />
          </>
        ) : null}
        {/* A widget has no shape to set: one line says why its corner points only change its width. */}
        {/* Any other page is framed as it is: one line says what to expect, since some sites refuse to be framed. */}
        {!widget && !make && isPageLink(embed.url) ? (
          <p data-field="page-note">{"Frames this page in the block's box. If it stays blank, that site doesn't allow other sites to frame it."}</p>
        ) : null}
        {widget ? <p data-field="widget-note">Runs {widget.name} on the page, with no box around it. It follows your theme and sets its own height, so the corner points change its width only.</p> : null}
        <label>
          Title
          <input type="text" placeholder={widget?.name ?? "Figma prototype"} value={embed.title ?? ""} onChange={(e) => set({ title: e.target.value || undefined })} />
        </label>
        <label>
          Caption
          <input data-field="caption" type="text" placeholder="A short caption" value={embed.caption ?? ""} onChange={(e) => set({ caption: e.target.value || undefined })} />
        </label>
      </>
    );
  }
  if (block.type === "BeforeAfter") {
    const pair = props as unknown as BlockProps<"BeforeAfter">;
    fields = (
      <>
        {/* An upload lands on the block as it is then, so one side's upload never undoes the other's. */}
        <ImagePicker value={pair.before} onChange={(before) => set({ before })} field={{ label: "Before image" }} />
        <ImagePicker value={pair.after} onChange={(after) => set({ after })} field={{ label: "After image" }} />
        <label>
          Before label
          <input type="text" placeholder="Before" value={pair.labels.before} onChange={(e) => set({ labels: { ...pair.labels, before: e.target.value } })} />
        </label>
        <label>
          After label
          <input type="text" placeholder="After" value={pair.labels.after} onChange={(e) => set({ labels: { ...pair.labels, after: e.target.value } })} />
        </label>
        <label>
          Slider starts at (%)
          <input
            type="number"
            min={0}
            max={100}
            value={pair.startPosition}
            onChange={(e) => {
              const at = Number(e.target.value);
              if (e.target.value !== "" && at >= 0 && at <= 100) set({ startPosition: at });
            }}
          />
        </label>
      </>
    );
  }
  return (
    <div ref={box} style={{ display: "contents" }}>
      <Popover title={`${BLOCK_NAMES[block.type]} block · Settings`} onClose={onClose}>
        {/* An upload from here shows on this block on the page too (lib/puck/uploads.ts). */}
        <UploadOwner value={block.props.id}>{fields}</UploadOwner>
      </Popover>
    </div>
  );
}
