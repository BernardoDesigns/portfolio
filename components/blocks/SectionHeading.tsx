import { SlabHeading } from "../SlabHeading";

export function SectionHeading({ eyebrow, title, anchor }: { eyebrow?: string; title: string; anchor?: string }) {
  return (
    <div id={anchor || undefined} className="section-heading">
      {eyebrow ? <p>{eyebrow}</p> : null}
      <SlabHeading as="h2" variant="section">
        {title}
      </SlabHeading>
    </div>
  );
}
