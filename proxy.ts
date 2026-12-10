import { NextResponse, type NextRequest } from "next/server";
import { listPublicSlugs } from "./lib/content/repo";

/**
 * With Cache Components a check inside the page runs after the prerendered shell is sent, so the status stays 200.
 * Answering here, before any rendering, is what gives a hidden or unknown slug a real 404.
 */
export function proxy(request: NextRequest) {
  const slug = request.nextUrl.pathname.split("/")[2];
  if (listPublicSlugs().includes(slug)) return NextResponse.next();
  // No route matches this path, so Next serves its not-found page with status 404.
  return NextResponse.rewrite(new URL("/404", request.url));
}

export const config = { matcher: "/work/:slug" };
