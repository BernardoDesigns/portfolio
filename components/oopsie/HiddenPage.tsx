import { SiteNav } from "../SiteNav";
import { NotFoundStage } from "./NotFoundStage";

/** The query that asks a hidden page's address for the password dialog. */
export const ASK_PASSWORD = "password";

/**
 * What a page behind the password shows a visitor who hasn't given it (Bernardo, Dec 27, 2026: fork the 404 "to be
 * similar but show Oopsie this page is hidden and a link to the password dialogue"). The 404's room and print, with the
 * way on leading to the password dialog at the same address. It names nothing of the page. Draw it inside the site
 * layout's frame.
 */
export function HiddenPage() {
  return (
    <div className="oops">
      <SiteNav />
      <NotFoundStage second="Page hidden" line="This one is for invited eyes." word="SHH" way={{ href: `?${ASK_PASSWORD}`, label: "Enter password", plain: true }} />
    </div>
  );
}
