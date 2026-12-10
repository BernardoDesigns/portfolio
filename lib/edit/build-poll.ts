import type { BuildState } from "../stores/types";

/** slow: still building after 5 minutes. unchecked: three asks in a row got no answer. */
export type BuildLine = BuildState | "slow" | "unchecked";

type Page = Pick<Document, "hidden" | "addEventListener" | "removeEventListener">;

const EVERY = 5_000;
const FOR = 5 * 60_000;
const TRIES = 3;

/**
 * Asks how the build is going every 5 s until it's live or failed, for up to 5 minutes, and shows each answer that ends
 * it. A hidden tab doesn't ask; showing it again asks at once (and a last time, if the 5 minutes ran out meanwhile).
 * Returns stop.
 */
export function pollBuild(check: () => Promise<BuildState>, show: (line: BuildLine) => void, page: Page = document): () => void {
  const until = Date.now() + FOR;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let done = false;
  let asking = false;
  let failures = 0;

  const finish = (line: BuildLine) => {
    stop();
    show(line);
  };
  const schedule = () => {
    if (!done && !page.hidden && !timer) timer = setTimeout(ask, EVERY);
  };
  async function ask() {
    timer = undefined;
    if (done || asking || page.hidden) return;
    asking = true;
    const state = await check().catch(() => null);
    asking = false;
    if (done) return;
    if (state === "live" || state === "failed") return finish(state);
    failures = state ? 0 : failures + 1;
    if (failures === TRIES) return finish("unchecked");
    if (Date.now() >= until) return finish("slow");
    schedule();
  }
  const visibility = () => {
    clearTimeout(timer);
    timer = undefined;
    if (!page.hidden) void ask();
  };
  function stop() {
    done = true;
    clearTimeout(timer);
    page.removeEventListener("visibilitychange", visibility);
  }

  page.addEventListener("visibilitychange", visibility);
  schedule();
  return stop;
}
