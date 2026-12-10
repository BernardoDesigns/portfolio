import { NextResponse, type NextRequest } from "next/server";
import { listPublicSlugs } from "./lib/content/repo";

/** Published content only changes with a new build and deploy, so the slugs are read once per server process. */
let publicSlugs: Set<string> | undefined;

/**
 * With Cache Components a check inside the page runs after the prerendered shell is sent, so the status stays 200.
 * Answering here, before any rendering, is what gives a hidden or unknown slug a real 404.
 */
export function proxy(request: NextRequest) {
  publicSlugs ??= new Set(listPublicSlugs());
  if (publicSlugs.has(request.nextUrl.pathname.split("/")[2])) return NextResponse.next();
  // The status is explicit: Vercel serves the prerendered /404 as a static file with 200 (next start gave 404).
  return NextResponse.rewrite(new URL("/404", request.url), { status: 404 });
}

export const config = { matcher: "/work/:slug" };
