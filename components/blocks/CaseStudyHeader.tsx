import type { ReactNode } from "react";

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

/** The case study's header: an eyebrow, the headline, the summary, the full-bleed cover and up to 3 metrics under one rule. */
export function CaseStudyHeader({ title, client, role, year, summary, cover, metrics = [] }: Props) {
  const shown = metrics.slice(0, MAX_METRICS);
  return (
    <header className="case-header">
      <div className="case-eyebrow">
        <span>{client}</span> <span aria-hidden="true">·</span> <span>{role}</span> <span aria-hidden="true">·</span> <span>{year}</span>
      </div>
      <h1>{title}</h1>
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
  );
}
