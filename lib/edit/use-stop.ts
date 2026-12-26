"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { stopBuild } from "./actions";
import type { StopAnswer } from "./build-stop";

/** null: no stop asked. stopping: asked, no answer yet. Then how it went. */
export type StopLine = null | "stopping" | StopAnswer;

/** What the bar and its note say about a stop. */
export const STOP_WORDS: Record<StopAnswer, string> = {
  stopped: "Stopped. The site still shows the last version.",
  late: "Too late to stop: the build had finished.",
  error: "Couldn't stop the build, so it is still publishing.",
};

/**
 * Stop for one publish at a time. Publish answers with its commit a second or so after the press, and Stop can be
 * pressed before that: the ask then waits for the commit. onStopped: the build is canceled, so nothing is left to follow.
 */
export function useStop(onStopped: () => void) {
  const [line, setLine] = useState<StopLine>(null);
  // Which publish this is: an answer for an earlier one is dropped.
  const run = useRef(0);
  const commit = useRef<string | null | undefined>(undefined);
  const asked = useRef(false);
  const stopped = useRef(onStopped);
  useEffect(() => void (stopped.current = onStopped));

  const send = useCallback(async (sha: string) => {
    const mine = run.current;
    const answer = await stopBuild(sha).catch(() => "error" as const);
    if (mine !== run.current) return;
    if (answer === "stopped") stopped.current();
    setLine(answer);
  }, []);

  /** A publish begins, or its stop is over: nothing asked. */
  const reset = useCallback(() => {
    run.current += 1;
    commit.current = undefined;
    asked.current = false;
    setLine(null);
  }, []);
  /** The publish went through. null: nothing builds (a locked study), so it is live already. */
  const landed = useCallback(
    (sha: string | null) => {
      commit.current = sha;
      if (!asked.current) return;
      if (sha) void send(sha);
      else setLine("late");
    },
    [send],
  );
  const press = useCallback(() => {
    if (asked.current) return;
    asked.current = true;
    setLine("stopping");
    if (commit.current) void send(commit.current);
    else if (commit.current === null) setLine("late");
  }, [send]);

  return { line, reset, landed, press };
}
