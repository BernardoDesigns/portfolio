import { Fragment, ViewTransition, type CSSProperties, type ReactNode } from "react";
import { pourProps } from "../case-transition";
import { headlineFit } from "../headline-fit";
import { MetricValue } from "./MetricValue";

type Props = {
  title: string;
  /**
   * Renders the headline when the title is not a string (an inline field on the editor canvas), which the server cannot
   * measure. The editor passes FitHeadline here, so the public page never imports that client code. Default: a plain h1.
   */
  headline?: (title: ReactNode) => ReactNode;
  client: ReactNode;
  role: ReactNode;
  /**
   * The eyebrow's third label, after the role (Bernardo, Dec 28, 2026). A string with nothing in it, or none: the label
   * and its dot are not drawn. The editor passes its field, which is always drawn so there is something to type into.
   */
  detail?: ReactNode;
  summary: ReactNode;
  /** The kind-of-work words, on their own line over the eyebrow (Bernardo, Dec 25, 2026). None: the line is not drawn. */
  labels?: readonly string[];
  /** The editor's stand-in for that line: the labels as a button that opens their picker. The public page passes none. */
  labelSlot?: ReactNode;
  /**
   * The header anchor (Bernardo, Dec 25, 2026), which took the cover image's place between the summary and the metrics.
   * Its own component draws it; none is passed until it is built, and nothing is drawn there.
   */
  anchor?: ReactNode;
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
 * The case study's header: its labels if it has any, an eyebrow of client, role and a third label if it has one (no year: Bernardo, Dec 25, 2026), the headline, the summary, the header anchor once there is one and up to 3 metrics under one rule.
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

export function CaseStudyHeader({ title, headline = plainHeadline, client, role, detail, summary, labels = [], labelSlot, anchor, metrics = [], addMetric, removeMetric }: Props) {
  const shown = metrics.slice(0, MAX_METRICS);
  const adding = addMetric !== undefined && shown.length < MAX_METRICS;
  const third = typeof detail === "string" ? detail.trim() !== "" : detail != null && detail !== false;
  return (
    <ViewTransition {...pourProps}>
      <header className="case-header">
        {labelSlot ?? (labels.length > 0 && <div className="case-labels">{labelWords(labels)}</div>)}
        <div className="case-eyebrow">
          <span>{client}</span> <span aria-hidden="true">·</span> <span>{role}</span>
          {third && (
            <>
              {" "}
              <span aria-hidden="true">·</span> <span>{detail}</span>
            </>
          )}
        </div>
        {/* In the editor Puck may hand over an inline field instead of a string, which the server can't measure. */}
        {typeof title === "string" ? (
          <h1 style={{ "--headline-fit": headlineFit(title) } as CSSProperties}>{title}</h1>
        ) : (
          headline(title)
        )}
        {summary}
        {anchor}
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
