import type { ComponentProps } from "react";
import { SocialRow } from "./SocialRow";

/** The one footer, on the home page and under every case study: the social links and the copyright line. */
export function SiteFooter({ className, ...rest }: ComponentProps<"footer">) {
  return (
    <footer className={className ? `site-foot ${className}` : "site-foot"} {...rest}>
      <SocialRow />
      <p>© 2026 Bellwether Designs</p>
    </footer>
  );
}
