import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, sessionExpiry } from "./lib/auth/tokens";
import { listLinkableSlugs } from "./lib/content/repo";

/** Published content only changes with a new build and deploy, so the slugs are read once per server process. */
let linkableSlugs: Set<string> | undefined;

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (pathname.startsWith("/work/")) return work(pathname, request);
  return gate(pathname, request);
}

/**
 * With Cache Components a check inside the page runs after the prerendered shell is sent, so the status stays 200.
 * Answering here, before any rendering, is what gives an unpublished or unknown slug a real 404. A hidden study is let
 * through: its link works, it is only left out of the lists.
 */
function work(pathname: string, request: NextRequest) {
  linkableSlugs ??= new Set(listLinkableSlugs());
  if (linkableSlugs.has(pathname.split("/")[2])) return NextResponse.next();
  // A draft preview of an unpublished study. The page checks Draft Mode and the session again before showing a draft.
  if (request.cookies.has("__prerender_bypass") && sessionExpiry(request.cookies.get(SESSION_COOKIE)?.value)) {
    return NextResponse.next();
  }
  // The status is explicit: Vercel serves the prerendered /404 as a static file with 200 (next start gave 404).
  return NextResponse.rewrite(new URL("/404", request.url), { status: 404 });
}

/** The first line of defence for /edit and /api/edit*. Every action and edit route checks again on its own. */
function gate(pathname: string, request: NextRequest) {
  if (pathname === "/edit/sign-in" || sessionExpiry(request.cookies.get(SESSION_COOKIE)?.value)) {
    return NextResponse.next();
  }
  // A fetch from the editor can't use an HTML sign-in page, so the API gets a plain 401.
  if (pathname.startsWith("/api/")) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  // Sign-in lands back on the page asked for, and draws that study behind its dialog if the public can see it.
  const signIn = new URL("/edit/sign-in", request.url);
  signIn.searchParams.set("next", pathname);
  return NextResponse.redirect(signIn);
}

export const config = { matcher: ["/work/:slug", "/edit", "/edit/:path*", "/api/edit(.*)"] };
