"use client";

import { createContext, use, useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { StatusChip } from "@/components/editor/PointerMenu";
import { PageMenu } from "@/components/editor/PageMenu";
import type { SaveStatus } from "@/components/editor/types";
import type { HomeChange } from "../stores/types";
import { exitKeys, isEditKey, isMac } from "../shortcut/edit-shortcut";
import { buildStatus } from "./actions";
import { pollBuild, type BuildLine } from "./build-poll";
import { useEditLinks } from "./edit-links";
import { discardHomeDraft, publishHome, saveHomeDraft, type SitePage } from "./home";

/** Saves an edit into the home draft. Answers with the draft as kept (cleaned), or null when the save failed. */
type Edit = (patch: HomeChange) => Promise<HomeChange | null>;
const HomeEdit = createContext<Edit | null>(null);

/** What the home page's fields call with each edit. Outside the provider (Storybook) an edit is kept as typed and goes nowhere. */
export function useHomeEdit(): Edit {
  return use(HomeEdit) ?? (async (patch) => patch);
}

const said = (error: unknown) => (error instanceof Error ? error.message : String(error));
const BUILD: Record<Exclude<BuildLine, "building" | "live">, string> = {
  failed: "Published, but the site's build failed, so the site still shows the previous version. Vercel says why.",
  slow: "Published. Still building. Check back later.",
  unchecked: "Published. The build can't be checked from here. Vercel shows how it went.",
};

/**
 * Home in edit mode keeps a draft, as a case study does: every edit on the page saves into one stored draft, the bar at
 * the bottom right says where the page stands, and nothing reaches the site until Publish, which lands the whole draft
 * as one commit. Discard deletes the draft and loads the page again as the site has it.
 */
type Props = {
  initial: HomeChange;
  drafted: boolean;
  /** Whose draft this is. Each page keeps its own. */
  page?: SitePage;
  /** The public page this one edits: where Exit edit mode and the edit key go. */
  back?: string;
  /** The page's name, as the Page menu's discard question says it. */
  title?: string;
  children: ReactNode;
};

export function HomeEditing({ initial, drafted: loaded, page = "home", back = "/", title = "Home", children }: Props) {
  // The draft as the page has it, and as the store last kept it.
  const change = useRef(initial);
  const kept = useRef(initial);
  const [saving, setSaving] = useState(false);
  const [drafted, setDrafted] = useState(loaded);
  const [publishing, setPublishing] = useState(false);
  const publishingNow = useRef(false);
  // A publish this tab made, and how its build went. null: none yet, or an edit since.
  const [build, setBuild] = useState<BuildLine | null>(null);
  const [trouble, setTrouble] = useState("");
  // A publish that didn't go through: the button says Retry publish until the next try.
  const [publishFailed, setPublishFailed] = useState(false);
  // A save that didn't go through: the button says Not saved · Retry, and a press sends the edit again.
  const [unsaved, setUnsaved] = useState<HomeChange | null>(null);
  const [discarding, setDiscarding] = useState(false);
  const [pageOpen, setPageOpen] = useState(false);
  const [toolsOpen, setToolsOpen] = useState(false);
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const waiting = useRef(0);
  const stopBuild = useRef(() => {});
  useEffect(() => () => stopBuild.current(), []);

  /**
   * One save at a time, in the order the edits were made. Each sends the whole draft as it stands when its turn comes.
   * A save that fails takes the draft back to the last one kept and says why; the field that asked puts its words back.
   */
  const send = useCallback(() => {
    waiting.current += 1;
    setSaving(true);
    const run = queue.current.then(async () => {
      const sent = change.current;
      const result = await saveHomeDraft(sent, page).catch((thrown: unknown) => ({ ok: false as const, error: said(thrown) }));
      waiting.current -= 1;
      if (result.ok) {
        kept.current = result.change;
        setDrafted(true);
        setUnsaved(null);
      } else {
        // A later save still waiting carries the same edit, and fails the same way: it does the going back.
        if (waiting.current === 0) change.current = kept.current;
        setUnsaved(sent);
        setTrouble(`Couldn't save: ${result.error}`);
      }
      if (waiting.current === 0) setSaving(false);
      return result.ok ? result.change : null;
    });
    queue.current = run;
    return run;
  }, [page]);

  const edit = useCallback<Edit>(
    (patch) => {
      const hidden = patch.hidden ? { ...change.current.hidden, ...patch.hidden } : change.current.hidden;
      const photography = patch.photography ? { ...change.current.photography, ...patch.photography } : change.current.photography;
      change.current = { ...change.current, ...patch, ...(hidden ? { hidden } : {}), ...(photography ? { photography } : {}) };
      setUnsaved(null);
      // An edit after a publish starts a new draft: the last build's news no longer describes the page.
      stopBuild.current();
      setBuild(null);
      setTrouble("");
      return send();
    },
    [send],
  );

  async function publish() {
    setPublishing(true);
    publishingNow.current = true;
    setPublishFailed(false);
    setTrouble("");
    stopBuild.current();
    await queue.current;
    const result = await publishHome(page).catch((thrown: unknown) => ({ ok: false as const, error: said(thrown) }));
    setPublishing(false);
    publishingNow.current = false;
    if (!result.ok) {
      setPublishFailed(true);
      return setTrouble(result.error);
    }
    change.current = {};
    kept.current = {};
    setDrafted(false);
    const { commit } = result;
    if (!commit) return setBuild("live");
    setBuild("building");
    stopBuild.current = pollBuild(() => buildStatus(commit), setBuild);
  }

  async function discard() {
    setPageOpen(false);
    setDiscarding(true);
    await queue.current;
    const result = await discardHomeDraft(page).catch((thrown: unknown) => ({ ok: false as const, error: said(thrown) }));
    // A full load: the fields then show the site's own words and order, with no draft over them.
    if (result.ok) return window.location.reload();
    setDiscarding(false);
    setTrouble(result.error);
  }

  /**
   * Leaves edit mode for the public home, still signed in, once what was typed is kept: a field saves when focus leaves
   * it, so focus goes first. Mid-publish the answer would be skipped, so it waits to be asked again.
   */
  const leaving = useRef(false);
  const exit = useCallback(async (to: string = back) => {
    if (publishingNow.current || leaving.current) return;
    leaving.current = true;
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    await new Promise((resolve) => setTimeout(resolve, 50));
    // A save that failed answers null and stays here: the bar says why. A full load on purpose: the public home is then
    // drawn without any of the editor.
    if ((await queue.current) !== null && waiting.current === 0) return location.assign(to);
    leaving.current = false;
  }, [back]);
  // The site's own links (the bar, the footer, an index row) open the editor's side of where they lead, once the edit is kept.
  const go = useCallback((to: string) => void exit(to), [exit]);
  useEditLinks(typeof document === "undefined" ? undefined : document, go);
  // Cmd+Shift+E (Ctrl+Shift+E off a Mac) leaves, as it does in a case study: the public pages' listener stands down under /edit.
  useEffect(() => {
    const mac = isMac();
    const onKey = (event: KeyboardEvent) => {
      if (!isEditKey(event, mac)) return;
      event.preventDefault();
      void exit();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [exit]);

  const waitingOnBuild = build === "building";
  const status: SaveStatus = saving ? "saving" : unsaved ? "error" : drafted ? "saved" : build && build !== "live" ? "unpublished" : "live";
  const news = trouble || (build && build !== "building" && build !== "live" ? BUILD[build] : "");

  return (
    <HomeEdit value={edit}>
      {children}
      <StatusChip
        status={status}
        statusText={waitingOnBuild && status === "unpublished" ? "Publishing" : undefined}
        publishing={publishing || (waitingOnBuild && !drafted && !saving)}
        failed={saving ? undefined : unsaved ? "save" : publishFailed && drafted ? "publish" : undefined}
        canPublish={drafted && !saving}
        toolsOpen={toolsOpen}
        onAction={(action) => {
          if (action === "tools") return setToolsOpen((open) => !open);
          if (action === "page") return setPageOpen((open) => !open);
          if (action === "publish") return void publish();
          // The edit that wasn't kept, sent again as it was.
          // A full load after: a field that put its old words back then shows what was kept.
          if (action === "retry" && unsaved) return void edit(unsaved).then((kept) => kept && window.location.reload());
        }}
        pageOnly
        pageOpen={pageOpen}
      >
        {/* The same Page menu as a case study's, with the two items every page has (docs/specs/same-edit-mode.md). */}
        {pageOpen ? (
          <PageMenu
            only={["exit", "discard"]}
            title={title}
            onAction={(item) => {
              setPageOpen(false);
              if (item === "exit") void exit();
            }}
            onDiscard={() => void discard()}
            canDiscard={drafted && !publishing}
            onClose={() => setPageOpen(false)}
            exitHint={exitKeys()}
          />
        ) : discarding ? (
          <div className="editor-layer editor-surface" role="status">
            Discarding…
          </div>
        ) : news ? (
          <div className="editor-layer editor-surface" role="alert">
            {news}
          </div>
        ) : null}
      </StatusChip>
    </HomeEdit>
  );
}
