import { SiteFrame } from "../SiteFrame";
import { SiteNav } from "../SiteNav";
import { NotFoundStage } from "./NotFoundStage";

/** The 404 page. It brings its own grain and seams, because the root not-found page stands outside the site's layout. */
export function NotFoundPage() {
  return (
    <SiteFrame>
      <div className="oops">
        <SiteNav />
        <NotFoundStage />
      </div>
    </SiteFrame>
  );
}
