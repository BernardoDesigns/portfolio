"use client";

import { createUsePuck } from "@puckeditor/core";
import { useState } from "react";
import { SettingsPopover } from "../../components/editor/SettingsPopover";
import type { CaseStudy } from "../content/schema";

const usePuck = createUsePuck();
type RootProps = CaseStudy["root"]["props"];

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

  return (
    // The bar holds presses so the canvas keeps its selection; a field here needs its press to take focus.
    <div style={{ display: "contents" }} onMouseDown={(event) => event.stopPropagation()}>
      <SettingsPopover title="Case study · Settings" onClose={onClose}>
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
        <label>
          Hover line
          <input type="text" value={props.hoverLine ?? ""} onChange={(e) => set({ hoverLine: e.target.value || undefined })} />
        </label>
      </SettingsPopover>
    </div>
  );
}
