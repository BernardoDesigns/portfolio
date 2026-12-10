import type { CSSProperties, ReactNode } from "react";

type Props = {
  as?: "h1" | "h2" | "h3";
  // A CSS length, larger than the 36px default. Pass a token: "var(--type-mast-max)".
  size?: string;
  // Opt-in size step that picks a class. "section" is a section title: clamp(36px, 5vw, 64px).
  variant?: "section";
  children: ReactNode;
};

// The page heading and the section title are this one piece: the level changes,
// the look does not.
export function SlabHeading({ as: Tag = "h2", size, variant, children }: Props) {
  const style = size ? ({ "--slab-heading-size": size } as CSSProperties) : undefined;
  const className = variant ? `slab slab-heading slab-heading-${variant}` : "slab slab-heading";
  return (
    <Tag className={className} style={style}>
      {children}
    </Tag>
  );
}
