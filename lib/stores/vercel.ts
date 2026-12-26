/** How a stop went. none: Vercel has no production deployment for the commit yet, so ask again in a moment. */
export type StopResult = "stopped" | "late" | "none";
export type BuildStopper = (commit: string) => Promise<StopResult>;

export type VercelConfig = {
  /** A Vercel access token that may cancel the project's deployments. Never logged, never sent to the browser. */
  token: string;
  /** Narrows the search to one project, when Vercel says which this is. */
  projectId?: string;
  /** Only a token for the whole account needs it, to name the team. */
  teamId?: string;
};

const API = "https://api.vercel.com";

type Listed = { deployments?: { uid?: string; state?: string; readyState?: string }[] };

/**
 * Stops the production build of a publish commit: finds the deployment Vercel made for the commit, and cancels it
 * while it is queued or building. A canceled build never reaches visitors; the commit stays in the repo, and the next
 * build has it. late: the build had finished (READY), so there was nothing left to cancel.
 * Vercel's REST API: GET /v7/deployments?sha=&target=production, PATCH /v12/deployments/{id}/cancel (400 once the
 * deployment is READY, ERROR or CANCELED).
 */
export function vercelStopper(config: VercelConfig, fetcher: typeof fetch = fetch): BuildStopper {
  const headers = { authorization: `Bearer ${config.token}` };
  const scope = (url: URL) => {
    if (config.teamId) url.searchParams.set("teamId", config.teamId);
    return url;
  };
  return async (commit) => {
    if (!/^[0-9a-f]{40}$/.test(commit)) throw new Error("not a commit sha");
    const list = new URL(`${API}/v7/deployments`);
    list.searchParams.set("sha", commit);
    list.searchParams.set("target", "production");
    list.searchParams.set("limit", "5");
    if (config.projectId) list.searchParams.set("projectId", config.projectId);
    const found = await fetcher(scope(list), { headers, cache: "no-store" });
    // The status only: Vercel's body can name the account.
    if (!found.ok) throw new Error(`Vercel deployments: ${found.status}`);
    // Newest first, and a publish commit has one production deployment.
    const deployment = ((await found.json()) as Listed).deployments?.[0];
    if (!deployment?.uid) return "none";
    const state = deployment.state ?? deployment.readyState;
    if (state === "READY") return "late";
    // Not live either way: already canceled, or it broke by itself.
    if (state === "CANCELED" || state === "ERROR" || state === "DELETED") return "stopped";
    const canceled = await fetcher(scope(new URL(`${API}/v12/deployments/${encodeURIComponent(deployment.uid)}/cancel`)), { method: "PATCH", headers, cache: "no-store" });
    if (canceled.ok) return "stopped";
    // It finished between the two calls.
    if (canceled.status === 400) return "late";
    throw new Error(`Vercel cancel: ${canceled.status}`);
  };
}
