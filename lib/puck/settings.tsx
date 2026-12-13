"use client";

import { createUsePuck, useGetPuck } from "@puckeditor/core";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { SettingsPopover } from "../../components/editor/SettingsPopover";
import type { BlockProps, CaseStudy } from "../content/schema";
import { isSafeHref } from "../content/urls";
import { BLOCK_NAMES } from "./frames";
import { fillVideo, ImagePicker, VideoLink, type Picked } from "./media-fields";

const usePuck = createUsePuck();
type RootProps = CaseStudy["root"]["props"];
type Metric = NonNullable<RootProps["metrics"]>[number];

const Popover = SettingsPopover;

/**
 * The study's settings, from Page > Settings or the header's Settings. Each change is a root change, so it saves and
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
  const promise = (part: "lead" | "rest", value: string) => {
    const next = { lead: props.promise?.lead ?? "", rest: props.promise?.rest ?? "", [part]: value };
    set({ promise: next.lead || next.rest ? next : undefined });
  };

  // The hero's numbers: typed in place on the page, or here. The last one removed leaves the field out.
  const metrics = props.metrics ?? [];
  const setMetrics = (next: Metric[]) => set({ metrics: next.length ? next : undefined });
  const metric$ = (at: number, change: Partial<Metric>) => setMetrics(metrics.map((m, i) => (i === at ? { ...m, ...change } : m)));

  return (
    <Popover title="Case study · Settings" onClose={onClose}>
      <label>
        Slug
        {/* Renaming moves the draft, the live page and its media: that's its own piece of work, after this. */}
        <input type="text" value={slug} readOnly aria-describedby="slug-note" />
      </label>
      <p id="slug-note">Set when the study was made. Renaming comes later.</p>
      <label>
        <input type="checkbox" checked={props.hidden ?? false} onChange={(e) => set({ hidden: e.target.checked })} />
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
      <label>
        Promise, first part
        <input type="text" value={props.promise?.lead ?? ""} onChange={(e) => promise("lead", e.target.value)} />
      </label>
      <label>
        Promise, second part
        <input type="text" value={props.promise?.rest ?? ""} onChange={(e) => promise("rest", e.target.value)} />
      </label>
      <ImagePicker value={props.cover} onChange={(cover) => set({ cover })} field={{ label: "Cover" }} />
      <fieldset>
        <legend>Hero numbers (up to 3)</legend>
        {metrics.map((metric, i) => (
          <div key={i} className="editor-field">
            <label>
              Number {i + 1}
              <input type="text" value={metric.value} onChange={(e) => metric$(i, { value: e.target.value })} />
            </label>
            <label>
              Label {i + 1}
              <input type="text" value={metric.label} onChange={(e) => metric$(i, { label: e.target.value })} />
            </label>
            <button type="button" onClick={() => setMetrics(metrics.filter((_, at) => at !== i))}>
              Remove number {i + 1}
            </button>
          </div>
        ))}
        {metrics.length < 3 && (
          <button type="button" onClick={() => setMetrics([...metrics, { value: "", label: "" }])}>
            Add a number
          </button>
        )}
      </fieldset>
      <label>
        Hover line
        <input type="text" value={props.hoverLine ?? ""} onChange={(e) => set({ hoverLine: e.target.value || undefined })} />
      </label>
    </Popover>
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

type Block = { type: keyof typeof BLOCK_NAMES; props: Record<string, unknown> & { id: string } };
/** Which field the bar asked for: image mode's Replace image, Alt text and Caption open this popover there. */
export type FieldAsked = "replace" | "alt" | "caption" | undefined;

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
  const box = useRef<HTMLDivElement>(null);
  // The kit focuses the first field; the one the bar asked for takes it after.
  useEffect(() => {
    if (!asked) return;
    requestAnimationFrame(() => {
      const field = box.current?.querySelector<HTMLElement>(`[data-field=${asked}]`);
      field?.focus();
    });
  }, [asked, n]);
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
        {/* The file, its upload note and the alt text. An upload keeps the alt and caption typed meanwhile. */}
        <ImagePicker value={image.image} onChange={(next) => set({ image: next })} picked={picked} />
        <label>
          Caption
          <input data-field="caption" type="text" value={image.caption ?? ""} onChange={(e) => set({ caption: e.target.value || undefined })} />
        </label>
        <ImageLink key={image.id} value={image.link ?? ""} onChange={(link) => set({ link })} />
      </>
    );
  }
  if (block.type === "Divider" || block.type === "Spacer") {
    const size = (props as unknown as BlockProps<"Divider">).size;
    fields = (
      <label>
        Size
        <select value={size} onChange={(e) => set({ size: e.target.value })}>
          <option value="sm">Small</option>
          <option value="md">Medium</option>
          <option value="lg">Large</option>
        </select>
      </label>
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
          <input type="text" value={pair.labels.before} onChange={(e) => set({ labels: { ...pair.labels, before: e.target.value } })} />
        </label>
        <label>
          After label
          <input type="text" value={pair.labels.after} onChange={(e) => set({ labels: { ...pair.labels, after: e.target.value } })} />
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
        {fields}
      </Popover>
    </div>
  );
}
