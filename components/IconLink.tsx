import Link from "next/link";
import type { ReactNode } from "react";

// A 24px glyph in a 44 by 44px hit area. The label is the accessible name, so it is
// required. A link to another site opens in a new tab, so the portfolio stays open behind it;
// a page of this site and an email address open in place.
export function IconLink({ icon, label, href }: { icon: ReactNode; label: string; href: string }) {
  if (href.startsWith("/")) {
    return (
      <Link href={href} aria-label={label} className="icon-link">
        {icon}
      </Link>
    );
  }
  const away = /^https?:/.test(href) ? { target: "_blank", rel: "noreferrer" } : {};
  return (
    <a href={href} aria-label={label} className="icon-link" {...away}>
      {icon}
    </a>
  );
}
