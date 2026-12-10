import type { CSSProperties, ReactNode } from "react";

type Props = {
  as?: "h1" | "h2" | "h3";
  // A CSS length, larger than the 36px default. Pass a token: "var(--type-mast-max)".
  size?: string;
  children: ReactNode;
};

// The page heading and the section title are this one piece: the level changes,
// the look does not.
export function SlabHeading({ as: Tag = "h2", size, children }: Props) {
  const style = size ? ({ "--slab-heading-size": size } as CSSProperties) : undefined;
  return (
    <Tag className="slab slab-heading" style={style}>
      {children}
    </Tag>
  );
}
