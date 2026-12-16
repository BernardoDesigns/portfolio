"use client";

import { createContext, use, useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { StatusChip } from "@/components/editor/PointerMenu";
import { Group, Tool } from "@/components/editor/tools";
import type { SaveStatus } from "@/components/editor/types";
import type { HomeChange } from "../stores/types";
import { isEditKey, isMac } from "../shortcut/edit-shortcut";
import { buildStatus } from "./actions";
import { pollBuild, type BuildLine } from "./build-poll";
import { discardHomeDraft, publishHome, saveHomeDraft } from "./home";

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

type Ask = null | "discard" | "discarding";

/**
 * Home in edit mode keeps a draft, as a case study does: every edit on the page saves into one stored draft, the bar at
 * the bottom right says where the page stands, and nothing reaches the site until Publish, which lands the whole draft
 * as one commit. Discard deletes the draft and loads the page again as the site has it.
 */
export function HomeEditing({ initial, drafted: loaded, children }: { initial: HomeChange; drafted: boolean; children: ReactNode }) {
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
  const [ask, setAsk] = useState<Ask>(null);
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
      const result = await saveHomeDraft(change.current).catch((thrown: unknown) => ({ ok: false as const, error: said(thrown) }));
      waiting.current -= 1;
      if (result.ok) {
        kept.current = result.change;
        setDrafted(true);
      } else {
        // A later save still waiting carries the same edit, and fails the same way: it does the going back.
        if (waiting.current === 0) change.current = kept.current;
        setTrouble(`Couldn't save: ${result.error}`);
      }
      if (waiting.current === 0) setSaving(false);
      return result.ok ? result.change : null;
    });
    queue.current = run;
    return run;
  }, []);

  const edit = useCallback<Edit>(
    (patch) => {
      const hidden = patch.hidden ? { ...change.current.hidden, ...patch.hidden } : change.current.hidden;
      change.current = { ...change.current, ...patch, ...(hidden ? { hidden } : {}) };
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
    const result = await publishHome().catch((thrown: unknown) => ({ ok: false as const, error: said(thrown) }));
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
    setAsk("discarding");
    await queue.current;
    const result = await discardHomeDraft().catch((thrown: unknown) => ({ ok: false as const, error: said(thrown) }));
    // A full load: the fields then show the site's own words and order, with no draft over them.
    if (result.ok) return window.location.reload();
    setAsk(null);
    setTrouble(result.error);
  }

  /**
   * Leaves edit mode for the public home, still signed in, once what was typed is kept: a field saves when focus leaves
   * it, so focus goes first. Mid-publish the answer would be skipped, so it waits to be asked again.
   */
  const leaving = useRef(false);
  const exit = useCallback(async () => {
    if (publishingNow.current || leaving.current) return;
    leaving.current = true;
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    await new Promise((resolve) => setTimeout(resolve, 50));
    // A save that failed answers null and stays here: the bar says why. A full load on purpose: the public home is then
    // drawn without any of the editor.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    if ((await queue.current) !== null && waiting.current === 0) return location.assign("/");
    leaving.current = false;
  }, []);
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
  const status: SaveStatus = saving ? "saving" : drafted ? "saved" : build && build !== "live" ? "unpublished" : "live";
  const news = trouble || (build && build !== "building" && build !== "live" ? BUILD[build] : "");

  return (
    <HomeEdit value={edit}>
      {children}
      <StatusChip
        status={status}
        statusText={waitingOnBuild && status === "unpublished" ? "Publishing" : undefined}
        publishing={publishing || (waitingOnBuild && !drafted && !saving)}
        failed={publishFailed && drafted && !saving ? "publish" : undefined}
        canPublish={drafted && !saving}
        toolsOpen={toolsOpen}
        onAction={(action) => {
          if (action === "tools") return setToolsOpen((open) => !open);
          if (action === "publish") return void publish();
        }}
        pageTools={
          <Group>
            <Tool label="Discard draft" disabled={!drafted || publishing || ask !== null} onPress={() => setAsk("discard")} />
            <Tool label="Exit edit mode" disabled={publishing || ask !== null} onPress={() => void exit()} />
          </Group>
        }
      >
        {ask ? (
          <div className="editor-layer editor-surface" role="status">
            {ask === "discarding" ? (
              "Discarding…"
            ) : (
              <>
                Discard the home page&apos;s unpublished changes?{" "}
                <button type="button" className="editor-btn" onClick={() => void discard()}>
                  Discard
                </button>{" "}
                <button type="button" className="editor-btn" onClick={() => setAsk(null)}>
                  Keep editing
                </button>
              </>
            )}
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
