import { SiteNav } from "../SiteNav";
import { ConstructionStage } from "./ConstructionStage";

/**
 * What a visitor sees while the whole site is locked. Its bar is the site's own in its locked form (SiteNav, `closed`):
 * his logo and name, so the page says whose it is (Bernardo, Dec 28, 2026: "add my name and logo to the under
 * construction page"), then the camera, the envelope and the theme switch at every width. The photography page can be
 * sent by its link and opened with the password through the lock, so its icon stands here (Dec 27, 2026); while
 * photography isn't hidden the link comes back to this page. The envelope stays so a visitor can still write to him
 * (Dec 26, 2026). It asks for no data, so it stands with the rest of the site closed. Draw it inside the site layout's frame.
 */
export function ConstructionPage() {
  return (
    <div className="build">
      <SiteNav closed here />
      <ConstructionStage />
    </div>
  );
}
