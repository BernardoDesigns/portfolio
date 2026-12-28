import { SiteNav } from "../SiteNav";
import { NotFoundStage } from "./NotFoundStage";

/** The query that asks a hidden page's address for the password dialog. */
// The link carries a value (`?password=1`): Vercel drops a query with none on the way through the proxy's rewrite, and
// the page then never hears it was asked (found on PR 310's preview, Dec 27, 2026). The same holds for `?wrong=1`.
export const ASK_PASSWORD = "password";

/**
 * What a page behind the password shows a visitor who hasn't given it (Bernardo, Dec 27, 2026: fork the 404 "to be
 * similar but show Oopsie this page is hidden and a link to the password dialogue"). The 404's room and print, with the
 * way on leading to the password dialog at the same address. It names nothing of the page. Draw it inside the site
 * layout's frame.
 */
export function HiddenPage({ closed = false }: { /** The whole site is locked: the bar keeps only the camera, the envelope and the switch. */ closed?: boolean }) {
  return (
    <div className="oops">
      <SiteNav closed={closed} />
      <NotFoundStage second="Page hidden" line="This one is for invited eyes." word="SHH" way={{ href: `?${ASK_PASSWORD}=1`, label: "Enter password", plain: true }} />
    </div>
  );
}
