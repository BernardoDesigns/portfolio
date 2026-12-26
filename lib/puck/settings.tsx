"use client";

import { createUsePuck, useGetPuck } from "@puckeditor/core";
import { use, useEffect, useId, useRef, useState, type ReactNode } from "react";
import { SettingsPopover } from "../../components/editor/SettingsPopover";
import type { BlockProps, CaseStudy } from "../content/schema";
import { figmaCard, figmaLinkFrom, isFigmaLink, unframedFigmaProduct } from "../content/figma";
import { isPageLink, pageLinkFrom } from "../content/pages";
import { WIDGET_NAMES, widgetLinkFrom, widgetOf } from "../content/widgets";
import { tagsFromText, tagsProblem, tagsToText } from "../content/tags";
import { isSafeHref } from "../content/urls";
import { BLOCK_NAMES } from "./frames";
import { sameProportions } from "./proportions";
import { fillVideo, ImagePicker, MediaSlug, UploadOwner, VideoLink, type Picked } from "./media-fields";
import { MAX_SLIDES, MIN_SLIDES } from "../content/slides";
import { addSlideFiles, IMAGE_TYPES } from "./slide-files";
import { useUpload } from "./uploads";
import { ProgressLine } from "../../components/editor/ProgressLine";
import { CrossGlyph, ErrorGlyph, HandleGlyph } from "../../components/icons";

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

type Slides = BlockProps<"SlideShow">["slides"];

/**
 * Which image is Before and which is After, as two rows (Bernardo, Dec 26, 2026: "click and drag to swap the order"):
 * a grip on each, dragged onto the other row, swaps the two images. With a grip in focus the arrow key toward the other
 * row does the same. The two labels stay with their sides.
 */
function PairOrder({ pair, onSwap }: { pair: BlockProps<"BeforeAfter">; onSwap: () => void }) {
  const list = useRef<HTMLOListElement>(null);
  const [held, setHeld] = useState<number | null>(null);
  const rows = [
    { side: "Before", image: pair.before },
    { side: "After", image: pair.after },
  ];
  const nameOf = (image: BlockProps<"BeforeAfter">["before"]) => (image.src ? image.name || image.src.split("/").pop() || "image" : "no image yet");
  const swap = (from: number) => {
    onSwap();
    // The grip follows its image to the other row, so the arrow keys can bring it back.
    requestAnimationFrame(() => list.current?.querySelectorAll<HTMLElement>(".editor-slide-grip")[1 - from]?.focus());
  };
  return (
    <ol ref={list} className="editor-slides" aria-label="Before and after, in order">
      {rows.map(({ side, image }, index) => (
        <li
          key={side}
          data-held={held === index ? "" : undefined}
          onDragOver={(event) => held !== null && event.preventDefault()}
          onDrop={(event) => {
            event.preventDefault();
            if (held !== null && held !== index) onSwap();
            setHeld(null);
          }}
        >
          <div className="editor-slide-row">
            <button
              type="button"
              className="editor-slide-grip"
              draggable
              aria-label={`${side} image, ${nameOf(image)}. Drag it onto the other, or press the ${index === 0 ? "Down" : "Up"} arrow key, to swap the two.`}
              onDragStart={(event) => {
                event.dataTransfer.effectAllowed = "move";
                event.dataTransfer.setData("text/plain", side);
                setHeld(index);
              }}
              onDragEnd={() => setHeld(null)}
              onKeyDown={(event) => {
                if (event.key !== (index === 0 ? "ArrowDown" : "ArrowUp")) return;
                event.preventDefault();
                swap(index);
              }}
            >
              <HandleGlyph />
            </button>
            <span className="editor-file-name">
              {side} · {nameOf(image)}
            </span>
          </div>
        </li>
      ))}
    </ol>
  );
}

/**
 * A slide show's images, in order (Bernardo, Dec 26, 2026): a row each, with a grip that carries it to another place (or
 * Up and Down with the grip in focus), an x that takes it out, and its alt text. Under them, the field that adds more,
 * several at once. The captions are typed on the page, under each image.
 */
function SlideList({ id, slides, onChange }: { id: string; slides: Slides; onChange: (slides: Slides) => void }) {
  const slug = use(MediaSlug);
  const getPuck = useGetPuck();
  const field = useId();
  const list = useRef<HTMLOListElement>(null);
  const [held, setHeld] = useState<number | null>(null);
  const [problems, setProblems] = useState<string[]>([]);
  const uploading = useUpload(id);
  const full = slides.length >= MAX_SLIDES;
  const nameOf = (slide: Slides[number], index: number) => slide.image.name || slide.image.src.split("/").pop() || `Image ${index + 1}`;
  const move = (from: number, to: number) => {
    if (to < 0 || to >= slides.length || to === from) return;
    const next = [...slides];
    next.splice(to, 0, ...next.splice(from, 1));
    onChange(next);
    // The grip follows its row, so Up and Down keep working.
    requestAnimationFrame(() => list.current?.querySelectorAll<HTMLElement>(".editor-slide-grip")[to]?.focus());
  };
  return (
    <>
      {slides.length ? (
        <ol ref={list} className="editor-slides" aria-label="Images, in order">
          {slides.map((slide, index) => (
            <li
              key={`${slide.image.src}-${index}`}
              data-held={held === index ? "" : undefined}
              onDragOver={(event) => held !== null && event.preventDefault()}
              onDrop={(event) => {
                event.preventDefault();
                if (held !== null) move(held, index);
                setHeld(null);
              }}
            >
              <div className="editor-slide-row">
                <button
                  type="button"
                  className="editor-slide-grip"
                  draggable
                  aria-label={`Move image ${index + 1} of ${slides.length}, ${nameOf(slide, index)}. Up and Down arrow keys move it.`}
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
                <span className="editor-file-name">{nameOf(slide, index)}</span>
                <button type="button" className="editor-btn" aria-label={`Remove ${nameOf(slide, index)}`} onClick={() => onChange(slides.filter((_, at) => at !== index))}>
                  <CrossGlyph />
                </button>
              </div>
              <input
                type="text"
                aria-label={`Alt text for image ${index + 1} (optional)`}
                placeholder="Alt text (optional): what the image shows"
                value={slide.image.alt}
                onChange={(event) => onChange(slides.map((each, at) => (at === index ? { ...each, image: { ...each.image, alt: event.target.value } } : each)))}
              />
            </li>
          ))}
        </ol>
      ) : null}
      <div className="editor-field editor-file">
        <span id={`${field}-label`}>Images</span>
        <div className="editor-file-row" aria-disabled={full || undefined}>
          <span id={`${field}-action`} className="editor-file-action">
            {slides.length ? "Add images" : "Choose images"}
          </span>
          <span id={`${field}-name`} className="editor-file-name">
            {slides.length} of {MAX_SLIDES}
          </span>
          <input
            type="file"
            multiple
            disabled={full}
            accept={IMAGE_TYPES}
            data-field="slides"
            aria-labelledby={`${field}-label ${field}-action`}
            aria-describedby={`${field}-name`}
            onChange={async (event) => {
              const files = [...(event.currentTarget.files ?? [])];
              event.currentTarget.value = "";
              if (!files.length) return;
              setProblems([]);
              setProblems(await addSlideFiles(getPuck, id, slug, files));
            }}
          />
          {uploading && <ProgressLine value={uploading.value} />}
        </div>
        <p role="status" data-error={problems.length ? "" : undefined}>
          {problems.length ? <ErrorGlyph /> : null}
          {problems.length
            ? problems.join(" ")
            : uploading
              ? `${uploading.words}…`
              : full
                ? `A slide show holds ${MAX_SLIDES} images. Remove one to add another.`
                : slides.length < MIN_SLIDES
                  ? `Publish asks for at least ${MIN_SLIDES}. You can also drop images on the block.`
                  : "Type each caption on the page, under its image."}
        </p>
      </div>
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
  if (block.type === "SlideShow") {
    const show = props as unknown as BlockProps<"SlideShow">;
    fields = <SlideList id={show.id} slides={show.slides ?? []} onChange={(slides) => set({ slides })} />;
  }
  if (block.type === "BeforeAfter") {
    const pair = props as unknown as BlockProps<"BeforeAfter">;
    fields = (
      <>
        {/* An upload lands on the block as it is then, so one side's upload never undoes the other's. */}
        {pair.before.src || pair.after.src ? <PairOrder pair={pair} onSwap={() => set({ before: pair.after, after: pair.before })} /> : null}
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
    // The wrapper has no box, so the stylesheet names it to reach the popover: without that the popover missed the rules
    // that hang it on the side with room and let it scroll inside the window.
    <div ref={box} className="editor-layer-wrap" style={{ display: "contents" }}>
      <Popover title={`${BLOCK_NAMES[block.type]} block · Settings`} onClose={onClose}>
        {/* An upload from here shows on this block on the page too (lib/puck/uploads.ts). */}
        <UploadOwner value={block.props.id}>{fields}</UploadOwner>
      </Popover>
    </div>
  );
}
