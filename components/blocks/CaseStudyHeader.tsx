import { ViewTransition, type CSSProperties, type ReactNode } from "react";
import { morphProps, pourProps } from "../case-transition";
import { FitHeadline } from "../FitHeadline";
import { headlineFit } from "../headline-fit";

type Props = {
  title: string;
  client: ReactNode;
  role: ReactNode;
  year: number;
  summary: ReactNode;
  cover: { src: string; alt: string; width: number; height: number };
  metrics?: { value: ReactNode; label: ReactNode }[];
};

const MAX_METRICS = 3;

/**
 * The case study's header: an eyebrow, the headline, the summary, the full-bleed cover and up to 3 metrics under one rule.
 * React does not enter a ViewTransition that sits inside a host element which mounts with it, so the pour boundary wraps
 * the header itself. The headline has its own name, which takes it out of that snapshot: what pours in is the rest.
 */
export function CaseStudyHeader({ title, client, role, year, summary, cover, metrics = [] }: Props) {
  const shown = metrics.slice(0, MAX_METRICS);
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
          <FitHeadline>{title}</FitHeadline>
        )}
        {summary}
        {/* eslint-disable-next-line @next/next/no-img-element -- the cover keeps its own width and height from the content */}
        <img src={cover.src} alt={cover.alt} width={cover.width} height={cover.height} />
        {shown.length > 0 && (
          <dl>
            {shown.map(({ value, label }, i) => (
              <div key={i}>
                <dt>{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
        )}
      </header>
    </ViewTransition>
  );
}
