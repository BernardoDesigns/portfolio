import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, sessionExpiry } from "./lib/auth/tokens";
import { loadAllCaseStudies, offPublic, offSite } from "./lib/content/repo";
import { LOCKED_MARK } from "./lib/lock/mark";
import { getLockedStore, isSlug } from "./lib/stores";

/**
 * Published content only changes with a new build and deploy, so the slugs are read once per server process.
 * listed: in the public lists. linkable: has a page, the hidden ones too.
 */
let built: { listed: Set<string>; linkable: Set<string> } | undefined;

/** How long the private store gets to say whether a slug is locked. */
const STORE_WAIT_MS = 3000;
/** A locked study's address, gate or study: for this visitor only, and never for a search engine. */
const PRIVATE = { "cache-control": "private, no-store", "x-robots-tag": "noindex, nofollow" };

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (pathname.startsWith("/work/")) return work(pathname, request);
  return gate(pathname, request);
}

/**
 * With Cache Components a check inside the page runs after the prerendered shell is sent, so the status stays 200.
 * Answering here, before any rendering, is what gives an unpublished or unknown slug a real 404. A hidden study is let
 * through: its link works, it is only left out of the lists.
 *
 * A locked study is in the private store, not in the build. Its address goes to the page under a marked name, which
 * shows the password page or, to a visitor who gave the password, the study. That holds while an older build still has
 * the study's own static page: the store is asked before the build's list is believed.
 */
async function work(pathname: string, request: NextRequest) {
  const slug = pathname.split("/")[2];
  if (!built) {
    const studies = loadAllCaseStudies();
    built = { listed: new Set(studies.filter((study) => !offPublic(study)).map((study) => study.slug)), linkable: new Set(studies.filter((study) => !offSite(study)).map((study) => study.slug)) };
  }
  // A study in this build's public lists goes straight through, with no call to the private store: only a hidden study
  // can be locked, so the store being slow or down never touches an ordinary public page. The cost: a study hidden and
  // locked in one Publish keeps its public page until that Publish's build is live, as a hidden one does today.
  if (built.listed.has(slug)) return NextResponse.next();
  if (isSlug(slug)) {
    const locked = await lockedNow(slug);
    // Fail closed: a hidden or unknown slug may be a locked study, so with no answer nothing is shown.
    if (locked === undefined) {
      return new NextResponse("This page can't be reached right now. Try again in a minute.", { status: 503, headers: { ...PRIVATE, "retry-after": "30" } });
    }
    if (locked) {
      const to = request.nextUrl.clone();
      to.pathname = `/work/${LOCKED_MARK}${slug}`;
      return NextResponse.rewrite(to, { headers: PRIVATE });
    }
  }
  if (built.linkable.has(slug)) return NextResponse.next();
  // A draft preview of an unpublished study. The page checks Draft Mode and the session again before showing a draft.
  if (request.cookies.has("__prerender_bypass") && sessionExpiry(request.cookies.get(SESSION_COOKIE)?.value)) {
    return NextResponse.next();
  }
  // The status is explicit: Vercel serves the prerendered /404 as a static file with 200 (next start gave 404).
  return NextResponse.rewrite(new URL("/404", request.url), { status: 404 });
}

/** Whether the slug is locked, or undefined when the private store didn't say in time. */
async function lockedNow(slug: string): Promise<boolean | undefined> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const late = new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new Error(`no answer in ${STORE_WAIT_MS} ms`)), STORE_WAIT_MS);
    });
    return await Promise.race([getLockedStore().has(slug), late]);
  } catch (error) {
    console.error(`proxy: can't tell whether /work/${slug} is locked: ${error instanceof Error ? error.message : String(error)}`);
    return undefined;
  } finally {
    clearTimeout(timer);
  }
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
