import type { ReactNode } from "react";

type Props = {
  title: string;
  client: string;
  role: string;
  year: number;
  summary: ReactNode;
  cover: { src: string; alt: string; width: number; height: number };
};

/** The case study's header: title, client/role/year, summary and cover. Bare until the site lane styles it. */
export function CaseStudyHeader({ title, client, role, year, summary, cover }: Props) {
  return (
    <header>
      <h1>{title}</h1>
      <dl>
        <dt>Client</dt>
        <dd>{client}</dd>
        <dt>Role</dt>
        <dd>{role}</dd>
        <dt>Year</dt>
        <dd>{year}</dd>
      </dl>
      {summary}
      {/* eslint-disable-next-line @next/next/no-img-element -- the cover keeps its own width and height from the content */}
      <img src={cover.src} alt={cover.alt} width={cover.width} height={cover.height} />
    </header>
  );
}
