import type { NextRequest } from "next/server";
import { SESSION_COOKIE, VISITOR_COOKIE } from "@/lib/auth/tokens";

/**
 * PostHog, through this site's own address (lib/analytics/site-analytics.tsx sends here), so an ad blocker's list of
 * analytics domains doesn't drop the visit. A handler and not a rewrite in next.config.ts, because a rewrite would pass
 * the edit session and the locked studies' cookie on to PostHog. Only the headers named here ever leave.
 *
 * It sits under /api/, which the proxy's matcher leaves out, so the site lock doesn't stop it.
 */
const EVENTS = "https://us.i.posthog.com";
const ASSETS = "https://us-assets.i.posthog.com";
const WAIT_MS = 10_000;

const PASSED_ON = ["accept", "content-type", "content-encoding", "origin", "referer", "user-agent", "x-forwarded-for"];
const PASSED_BACK = ["cache-control", "content-type", "retry-after"];

const nothing = () => new Response(null, { status: 204, headers: { "cache-control": "no-store" } });

async function forward(request: NextRequest, { params }: RouteContext<"/api/pulse/[...path]">) {
  const { path } = await params;
  // Bernardo signed in to edit isn't a visitor, and may be looking at drafts.
  if (request.cookies.has(SESSION_COOKIE)) return nothing();
  // "s" is session replay, a recording of what's on screen. A locked study is never copied out of the private store.
  if (path[0] === "s" && request.cookies.has(VISITOR_COOKIE)) return nothing();

  const host = path[0] === "static" || path[0] === "array" ? ASSETS : EVENTS;
  const headers = new Headers();
  for (const [name, value] of request.headers) {
    if (PASSED_ON.includes(name) || name.startsWith("posthog-")) headers.set(name, value);
  }
  try {
    const answer = await fetch(`${host}/${path.map(encodeURIComponent).join("/")}${request.nextUrl.search}`, {
      method: request.method,
      headers,
      body: request.method === "POST" ? await request.arrayBuffer() : undefined,
      cache: "no-store",
      signal: AbortSignal.timeout(WAIT_MS),
    });
    const back = new Headers();
    for (const name of PASSED_BACK) {
      const value = answer.headers.get(name);
      if (value) back.set(name, value);
    }
    return new Response(answer.body, { status: answer.status, headers: back });
  } catch {
    return new Response(null, { status: 502, headers: { "cache-control": "no-store" } });
  }
}

export { forward as GET, forward as POST };
