import type { ReactNode } from "react";

// A 24px glyph in a 44 by 44px hit area. The label is the accessible name, so it is
// required. Links open in the same tab.
export function IconLink({ icon, label, href }: { icon: ReactNode; label: string; href: string }) {
  return (
    <a href={href} aria-label={label} className="icon-link">
      {icon}
    </a>
  );
}
