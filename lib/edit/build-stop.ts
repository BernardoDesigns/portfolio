import type { BuildStopper } from "../stores/vercel";

/** error: no answer from Vercel, or no build of this commit was found in time. The build goes on either way. */
export type StopAnswer = "stopped" | "late" | "error";

const TRIES = 5;
const EVERY = 1_500;

/**
 * Vercel takes a few seconds to start a build after the commit lands, so a stop pressed right after Publish asks a
 * few times before it gives up. A failure is logged by its message only, which carries a status code, never the token.
 */
export async function stopWithRetries(
  stop: BuildStopper,
  commit: string,
  wait: (ms: number) => Promise<void> = (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
): Promise<StopAnswer> {
  try {
    for (let attempt = 1; ; attempt++) {
      const answer = await stop(commit);
      if (answer !== "none") return answer;
      if (attempt === TRIES) return "error";
      await wait(EVERY);
    }
  } catch (error) {
    console.error(`stop build ${commit}: ${(error as Error).message}`);
    return "error";
  }
}

/**
 * A publish that made two commits (a study, then home) has two builds. Stopped means neither goes live, so the first
 * build's trouble is the answer: it carries the study, which would then be on the site whatever the second did.
 */
export const stopOfBoth = (first: StopAnswer, last: StopAnswer): StopAnswer => (first === "stopped" ? last : first);
