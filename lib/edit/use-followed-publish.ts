"use client";

import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { buildStatus } from "./actions";
import { pollBuild } from "./build-poll";
import { endWatch, onWatchChange, pageOf, readWatch, watchStatus, watchText, watchWords, type WatchEnd } from "./publish-watch";

export type Followed = {
  /** The dot wears the publishing ring for a publish this page isn't showing itself. */
  ring: boolean;
  /** What the dot says meanwhile. */
  status?: string;
  /** How that build ended, until it is read. open: the page that published, when it isn't this one. */
  note: { words: string; alert: boolean; open?: string } | null;
  /** The note was read. */
  done: () => void;
};

const none = () => null;

/**
 * Follows the publish this tab wrote down (lib/edit/publish-watch.ts) on every editor page. own: this page pressed that
 * Publish and is showing its build itself, so there is nothing to add here; the page ends the record when it has said
 * how the build went. On any other page, and on the publishing page once it stopped following (a load, or an edit on
 * home), the dot wears the ring and the end of the build is a note.
 */
export function useFollowedPublish(own: boolean): Followed {
  const text = useSyncExternalStore(onWatchChange, watchText, none);
  const watch = useMemo(() => readWatch(text), [text]);
  const here = typeof location === "undefined" ? "" : pageOf(location.pathname);
  const follow = watch !== null && !(own && watch.to === here);
  const commit = watch?.commit;
  const [ended, setEnded] = useState<{ commit: string; end: WatchEnd } | null>(null);
  const end = commit && ended?.commit === commit ? ended.end : null;
  // The commit whose build answered "building" here: the ring waits for that, so a build that ended on the way to this
  // page goes straight to its note.
  const [running, setRunning] = useState<string | null>(null);

  useEffect(() => {
    if (!follow || !commit || end) return;
    let stop = () => {};
    let gone = false;
    const show = (line: WatchEnd | "building") => {
      if (!gone && line !== "building") setEnded({ commit, end: line });
    };
    const check = () => buildStatus(commit);
    // Asked at once: the build may have ended on the way here. An ask with no answer counts as still building.
    void check()
      .catch(() => null)
      .then((state) => {
        if (gone) return;
        if (state === "live" || state === "failed") return show(state);
        setRunning(commit);
        stop = pollBuild(check, show);
      });
    return () => {
      gone = true;
      stop();
    };
  }, [follow, commit, end]);

  const done = useCallback(() => endWatch(commit), [commit]);
  if (!follow || !watch) return { ring: false, note: null, done };
  if (!end) return running === commit ? { ring: true, status: watchStatus(watch.name), note: null, done } : { ring: false, note: null, done };
  return {
    ring: false,
    note: { words: watchWords(watch.name, end, watch.later), alert: end !== "live", ...(watch.to !== here ? { open: watch.to } : {}) },
    done,
  };
}
