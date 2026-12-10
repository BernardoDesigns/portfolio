export function SectionHeading({ eyebrow, title, anchor }: { eyebrow?: string; title: string; anchor?: string }) {
  return (
    <div id={anchor || undefined}>
      {eyebrow ? <p>{eyebrow}</p> : null}
      <h2>{title}</h2>
    </div>
  );
}
