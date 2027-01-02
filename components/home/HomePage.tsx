import type { ReactNode } from "react";
import { SiteFooter } from "@/components/SiteFooter";
import { SocialMenu } from "@/components/SocialMenu";
import { SocialRow } from "@/components/SocialRow";
import { ThemeSwitch } from "@/components/ThemeSwitch";
import type { GitHubActivity } from "@/lib/github/activity";
import { Facade } from "./Facade";
import { HomeStory } from "./HomeStory";
import { RowDot } from "../case/RowPreviews";
import { IndexDock } from "./IndexDock";
import type { IndexPreview } from "./index-previews";
import { ScrollDot } from "./ScrollDot";
import { WorkLink } from "./WorkLink";
import { WipeIn } from "./WipeIn";

/** Home's rows in edit mode, and when nothing shows over them: a row carried, a row's menu open, the list draining into a study, a field open. */
const EDIT_LIST = ".home[data-editing] .index-edit-list";
const EDIT_QUIET = `${EDIT_LIST} [data-carried], ${EDIT_LIST} [aria-expanded="true"], [data-case-drain], :root[data-edit-parked]`;

export const LINES = ["Understand it", "Sketch it", "Build it", "Ship it"];

/**
 * The home page body, shared by the public home and /edit (home in edit mode), so the editor looks like the site.
 * The page passes the sentence, the story's lines and the index: plain text and IndexList in public, fields and the
 * index editor in edit mode. With `editing`, the story and the wipe-ins sit at rest and the scroll dot stays out, so every row can be
 * clicked at once. Imports nothing from the editor, so public pages stay editor-JS-free.
 */
export function HomePage({
  sentence,
  lines = LINES,
  words,
  index,
  previews,
  activity,
  editing = false,
}: {
  sentence: ReactNode;
  /** The scrub story's lines, from content/site.json. Missing: the built-in four. */
  lines?: string[];
  /** Edit mode: the lines as fields (list items), in place of the plain ones. */
  words?: ReactNode;
  index: ReactNode;
  /** What each row shows before it is opened: the window at the pointer, the dock on a phone. Edit mode has the window and no dock. */
  previews?: IndexPreview[];
  activity: GitHubActivity;
  editing?: boolean;
}) {
  return (
    <div className="home" data-editing={editing ? "" : undefined}>
      <HomeStory
        lines={lines}
        words={words}
        still={editing}
        header={
          <>
            <div className="home-top">
              <WorkLink />
              <SocialRow />
              <SocialMenu />
              <ThemeSwitch />
            </div>
            <h1 className="home-mast">
              <span>Bernardo</span> <span>Garcia</span>
            </h1>
            <div className="home-sentence">{sentence}</div>
            <hr className="home-rule" />
            {editing ? null : <ScrollDot previews={previews} />}
          </>
        }
      />
      <WipeIn className="home-rest" still={editing}>
        <div data-wipe>
          <hr className="home-rule" />
          <Facade activity={activity} />
        </div>
        <p id="work" className="home-label" data-wipe>
          Selected work
        </p>
        <div className="home-index">
          {/* Phones: a second pin on the first one's track, clipped to the index, so the mark shows behind the rows
              and never behind the GitHub strip. HomeStory sizes it. */}
          <div className="home-echo-track" aria-hidden="true">
            <div className="home-echo-pin">
              <div className="home-echo" />
            </div>
          </div>
          {index}
        </div>
        <SiteFooter data-wipe />
      </WipeIn>
      {previews && !editing ? <IndexDock previews={previews} /> : null}
      {/* Edit mode: the same window on the editor's rows, over the page and under the editor's bar, menus and dialogs. */}
      {previews && editing ? <RowDot previews={previews} list={EDIT_LIST} rowsOnly quiet={EDIT_QUIET} /> : null}
    </div>
  );
}
