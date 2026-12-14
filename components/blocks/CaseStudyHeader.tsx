import { ViewTransition, type CSSProperties, type ReactNode } from "react";
import { morphProps, pourProps } from "../case-transition";
import { headlineFit } from "../headline-fit";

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
  cover: { src: string; alt: string; width: number; height: number };
  metrics?: { value: ReactNode; label: ReactNode }[];
  /**
   * The editor's "Add a number" control, set as the metrics row's last cell while there are fewer than 3. With no
   * metrics the row and its rule still draw to hold it. The public page passes none, so its markup is unchanged.
   */
  addMetric?: ReactNode;
  /** The editor's remove control for the metric at `index`, set in that metric's cell. The public page passes none. */
  removeMetric?: (index: number) => ReactNode;
};

const MAX_METRICS = 3;

/**
 * The case study's header: an eyebrow, the headline, the summary, the full-bleed cover and up to 3 metrics under one rule.
 * React does not enter a ViewTransition that sits inside a host element which mounts with it, so the pour boundary wraps
 * the header itself. The headline has its own name, which takes it out of that snapshot: what pours in is the rest.
 */
const plainHeadline = (title: ReactNode) => <h1>{title}</h1>;

export function CaseStudyHeader({ title, headline = plainHeadline, client, role, year, summary, cover, metrics = [], addMetric, removeMetric }: Props) {
  const shown = metrics.slice(0, MAX_METRICS);
  const adding = addMetric !== undefined && shown.length < MAX_METRICS;
  return (
    <ViewTransition {...pourProps}>
      <header className="case-header">
        <div className="case-eyebrow">
          <span>{client}</span> <span aria-hidden="true">·</span> <span>{role}</span> <span aria-hidden="true">·</span> <span>{year}</span>
        </div>
        {/* In the editor Puck may hand over an inline field instead of a string: that carries no name to pair with a row. */}
        {typeof title === "string" ? (
          <ViewTransition {...morphProps(title)}>
            <h1 style={{ "--headline-fit": headlineFit(title) } as CSSProperties}>{title}</h1>
          </ViewTransition>
        ) : (
          headline(title)
        )}
        {summary}
        {/* eslint-disable-next-line @next/next/no-img-element -- the cover keeps its own width and height from the content */}
        <img src={cover.src} alt={cover.alt} width={cover.width} height={cover.height} />
        {(shown.length > 0 || adding) && (
          <dl>
            {shown.map(({ value, label }, i) => (
              <div key={i}>
                <dt>{label}</dt>
                <dd>{value}</dd>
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
