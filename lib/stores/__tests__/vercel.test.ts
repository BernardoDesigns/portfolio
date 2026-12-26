import { describe, expect, it } from "vitest";
import { getBuildStopper } from "../index";
import { vercelStopper } from "../vercel";

const SHA = "a".repeat(40);
const TOKEN = "secret-token-value";

type Call = { url: URL; method: string; auth: string | undefined };

/** Answers the list with `listed`, and the cancel with `cancel` (a status). */
function fake(listed: object | number, cancel = 200) {
  const calls: Call[] = [];
  const fetcher = (async (input: URL | RequestInfo, init?: RequestInit) => {
    const url = new URL(String(input));
    calls.push({ url, method: init?.method ?? "GET", auth: (init?.headers as Record<string, string> | undefined)?.authorization });
    if (url.pathname.endsWith("/cancel")) return new Response("{}", { status: cancel });
    return typeof listed === "number" ? new Response("{}", { status: listed }) : Response.json(listed);
  }) as typeof fetch;
  return { calls, fetcher };
}

describe("vercelStopper", () => {
  it("finds the commit's production deployment and cancels it while it builds", async () => {
    const { calls, fetcher } = fake({ deployments: [{ uid: "dpl_1", state: "BUILDING" }] });
    expect(await vercelStopper({ token: TOKEN, projectId: "prj_1", teamId: "team_1" }, fetcher)(SHA)).toBe("stopped");
    const [list, cancel] = calls;
    expect(list.url.origin + list.url.pathname).toBe("https://api.vercel.com/v7/deployments");
    expect(Object.fromEntries(list.url.searchParams)).toEqual({ sha: SHA, target: "production", limit: "5", projectId: "prj_1", teamId: "team_1" });
    expect(cancel.url.pathname).toBe("/v12/deployments/dpl_1/cancel");
    expect(cancel.url.searchParams.get("teamId")).toBe("team_1");
    expect(cancel.method).toBe("PATCH");
    expect(calls.map((call) => call.auth)).toEqual([`Bearer ${TOKEN}`, `Bearer ${TOKEN}`]);
  });

  it("cancels a queued build too, and names no project or team it wasn't given", async () => {
    for (const state of ["QUEUED", "INITIALIZING"]) {
      const { calls, fetcher } = fake({ deployments: [{ uid: "dpl_1", readyState: state }] });
      expect(await vercelStopper({ token: TOKEN }, fetcher)(SHA)).toBe("stopped");
      expect(calls).toHaveLength(2);
      expect([...calls[0].url.searchParams.keys()]).toEqual(["sha", "target", "limit"]);
    }
  });

  it("says none while Vercel has no deployment for the commit yet", async () => {
    for (const listed of [{ deployments: [] }, {}]) {
      const { calls, fetcher } = fake(listed);
      expect(await vercelStopper({ token: TOKEN }, fetcher)(SHA)).toBe("none");
      expect(calls).toHaveLength(1);
    }
  });

  it("says late for a finished build, and cancels nothing", async () => {
    const { calls, fetcher } = fake({ deployments: [{ uid: "dpl_1", state: "READY" }] });
    expect(await vercelStopper({ token: TOKEN }, fetcher)(SHA)).toBe("late");
    expect(calls).toHaveLength(1);
  });

  it("says late when the build finishes between the two calls (400)", async () => {
    const { fetcher } = fake({ deployments: [{ uid: "dpl_1", state: "BUILDING" }] }, 400);
    expect(await vercelStopper({ token: TOKEN }, fetcher)(SHA)).toBe("late");
  });

  it("counts a build that is already canceled or broken as stopped", async () => {
    for (const state of ["CANCELED", "ERROR"]) {
      const { calls, fetcher } = fake({ deployments: [{ uid: "dpl_1", state }] });
      expect(await vercelStopper({ token: TOKEN }, fetcher)(SHA)).toBe("stopped");
      expect(calls).toHaveLength(1);
    }
  });

  it("throws on any other answer, by status, without the token", async () => {
    const refused = vercelStopper({ token: TOKEN }, fake(403).fetcher)(SHA);
    await expect(refused).rejects.toThrow("Vercel deployments: 403");
    await expect(refused).rejects.not.toThrow(TOKEN);
    await expect(vercelStopper({ token: TOKEN }, fake({ deployments: [{ uid: "dpl_1", state: "BUILDING" }] }, 500).fetcher)(SHA)).rejects.toThrow("Vercel cancel: 500");
  });

  it("refuses anything that isn't a commit sha, before any call", async () => {
    const { calls, fetcher } = fake({ deployments: [] });
    await expect(vercelStopper({ token: TOKEN }, fetcher)("main")).rejects.toThrow("not a commit sha");
    expect(calls).toHaveLength(0);
  });
});

describe("getBuildStopper", () => {
  it("is a double locally, where nothing builds", async () => {
    expect(await getBuildStopper({ STORE: "fs" })!(SHA)).toBe("stopped");
  });

  it("is off on Vercel until the token is set, so the editor offers no Stop", () => {
    expect(getBuildStopper({ VERCEL_ENV: "production" })).toBeNull();
    expect(getBuildStopper({ VERCEL_ENV: "production", BUILD_STOP_TOKEN: TOKEN })).toBeTypeOf("function");
  });
});
