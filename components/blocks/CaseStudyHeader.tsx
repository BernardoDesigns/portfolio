import { Fragment, ViewTransition, type CSSProperties, type ReactNode } from "react";
import { pourProps } from "../case-transition";
import { headlineFit } from "../headline-fit";
import { MetricValue } from "./MetricValue";
import { DEFAULT_SHAPE, EmptySlot, shapeOf } from "./EmptySlot";
import { Picture, shapeProps } from "./Picture";

type Props = {
  title: string;
  /**
   * Renders the headline when the title is not a string (an inline field on the editor canvas), which the server cannot
   * measure. The editor passes FitHeadline here, so the public page never imports that client code. Default: a plain h1.
   */
  headline?: (title: ReactNode) => ReactNode;
  client: ReactNode;
  role: ReactNode;
  // A number on the public page; on /edit an in-place field.
  year: ReactNode;
  summary: ReactNode;
  /** The kind-of-work words, on their own line over the eyebrow (Bernardo, Dec 25, 2026). None: the line is not drawn. */
  labels?: readonly string[];
  /** The editor's stand-in for that line: the labels as a button that opens their picker. The public page passes none. */
  labelSlot?: ReactNode;
  cover: { src: string; alt: string; width: number; height: number };
  metrics?: { value: ReactNode; label: ReactNode }[];
  /**
   * The editor's "Add a highlight" control, set as the metrics row's last cell while there are fewer than 3. With no
   * metrics the row and its rule still draw to hold it. The public page passes none, so its markup is unchanged.
   */
  addMetric?: ReactNode;
  /** The editor's remove control for the metric at `index`, set in that metric's cell. The public page passes none. */
  removeMetric?: (index: number) => ReactNode;
};

const MAX_METRICS = 3;
/**
 * One clear pixel, for the canvas's cover img while there is no cover: an img with no file draws the browser's own edge
 * around itself, over the slot. Nothing is fetched.
 */
const BLANK = "data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==";

/**
 * The case study's header: its labels if it has any, an eyebrow, the headline, the summary, the full-bleed cover and up to 3 metrics under one rule.
 * React does not enter a ViewTransition that sits inside a host element which mounts with it, so the pour boundary wraps
 * the header itself. Inside it the headline slides in and the rest fades in after it (app/globals.css, case-open).
 */
const plainHeadline = (title: ReactNode) => <h1>{title}</h1>;

/** The labels on one line, a dot between them, as the eyebrow sets its own. */
export const labelWords = (labels: readonly string[]) =>
  labels.map((label, at) => (
    <Fragment key={label}>
      {at > 0 && <span aria-hidden="true"> · </span>}
      <span>{label}</span>
    </Fragment>
  ));

export function CaseStudyHeader({ title, headline = plainHeadline, client, role, year, summary, labels = [], labelSlot, cover, metrics = [], addMetric, removeMetric }: Props) {
  const shown = metrics.slice(0, MAX_METRICS);
  const adding = addMetric !== undefined && shown.length < MAX_METRICS;
  // An empty cover's shape: its own when it has a real size, else 16 by 9.
  const shape = shapeOf(cover) ?? DEFAULT_SHAPE;
  return (
    <ViewTransition {...pourProps}>
      <header className="case-header">
        {labelSlot ?? (labels.length > 0 && <div className="case-labels">{labelWords(labels)}</div>)}
        <div className="case-eyebrow">
          <span>{client}</span> <span aria-hidden="true">·</span> <span>{role}</span> <span aria-hidden="true">·</span> <span>{year}</span>
        </div>
        {/* In the editor Puck may hand over an inline field instead of a string, which the server can't measure. */}
        {typeof title === "string" ? (
          <h1 style={{ "--headline-fit": headlineFit(title) } as CSSProperties}>{title}</h1>
        ) : (
          headline(title)
        )}
        {summary}
        {/* No cover yet (a new study's is empty): the slot holds its place. Only a draft has one. */}
        {cover.src ? null : <EmptySlot kind="Cover" shape={shape} />}
        {removeMetric ? (
          // On the editor canvas (the one caller that passes the metric controls) the cover stays a bare img: the editor
          // finds it as `.case-header > img` to select and replace it. With no file it lies over the slot, in its shape.
          // eslint-disable-next-line @next/next/no-img-element -- the cover keeps its own width and height from the content
          <img src={cover.src || BLANK} alt={cover.alt} width={cover.width} height={cover.height} {...(cover.src ? {} : shapeProps(shape))} />
        ) : cover.src ? (
          // It bleeds to both window edges and is the first thing seen, so it asks for the whole window and loads first.
          <Picture {...cover} sizes="100vw" eager />
        ) : null}
        {(shown.length > 0 || adding) && (
          <dl>
            {shown.map(({ value, label }, i) => (
              <div key={i}>
                <dt>{label}</dt>
                <dd>
                  <MetricValue value={value} />
                </dd>
                {removeMetric && <span className="editor-metric-remove">{removeMetric(i)}</span>}
              </div>
            ))}
            {adding && <div className="case-add-metric">{addMetric}</div>}
          </dl>
        )}
      </header>
    </ViewTransition>
  );
}
