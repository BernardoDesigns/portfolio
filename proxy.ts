import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, VISITOR_COOKIE, sessionExpiry, visitorVersion } from "./lib/auth/tokens";
import { loadAllCaseStudies, lockedCardSlugs, offPublic, offSite } from "./lib/content/repo";
import { LOCKED_MARK } from "./lib/lock/mark";
import { CONSTRUCTION } from "./lib/lock/site";
import { getLockedStore, isSlug } from "./lib/stores";

/**
 * Published content only changes with a new build and deploy, so the slugs are read once per server process.
 * open: studies this build's public lists show from their own files. linkable: has a page in this build, the hidden
 * ones too. carded: locked studies this build's index lists, from their cards in site.json; the build has no page for them.
 */
let built: { open: Set<string>; linkable: Set<string>; carded: Set<string> } | undefined;

/** How long the private store gets to say whether a slug is locked. */
const STORE_WAIT_MS = 3000;
/** The shorter wait in front of a page this build shows to everyone: past it the page is served as built. */
const OPEN_WAIT_MS = 1200;
/** How long "not locked" is believed for such a page, so a busy public study asks the store twice a minute, not per view. */
const OPEN_MEMO_MS = 30_000;
/** A locked study's address, gate or study: for this visitor only, and never for a search engine. */
const PRIVATE = { "cache-control": "private, no-store", "x-robots-tag": "noindex, nofollow" };
/** Open pages the store said aren't locked, and until when that is believed. Only ever a "no": a "yes" is asked again each time. */
const notLocked = new Map<string, number>();

/** How long the private store gets to say whether the whole site is locked, in front of every public page. */
const SITE_WAIT_MS = 1200;
/** How long its answer is believed on this server, so a busy site asks the store four times a minute, not per view. */
const SITE_MEMO_MS = 15_000;
/** The store's last answer about the whole site, and until when it is believed without asking again. */
let site: { closed: boolean; until: number } | undefined;

/** The photography page and the later pages of its roll: /photography, /photography/2. */
const PHOTO_PAGE = /^\/photography(?:\/([1-9]\d{0,3}))?$/;
/** How long the store's answers about the photography page's lock and the password's version are believed. */
const PHOTOS_MEMO_MS = 15_000;
let photos: { closed: boolean; until: number } | undefined;
let password: { version: string | undefined; until: number } | undefined;

/**
 * Next keeps a second copy of every built page, for its own links: /work.rsc and /work.segments/_full.segment.rsc hold
 * all the words of /work. Asked for by name they are that page, so every rule here is the page's own.
 */
/** Where the photography page's own photos are served from (lib/content/photo-roll: PHOTOS_SLUG). */
const PHOTOS = "/media/photography/";

const PAGE_DATA = /(\.segments\/.+\.segment)?\.rsc$/;

export async function proxy(request: NextRequest) {
  const pathname = request.nextUrl.pathname.replace(PAGE_DATA, "");
  if (pathname === "/edit" || pathname.startsWith("/edit/") || pathname.startsWith("/api/edit")) return gate(pathname, request);
  // Everything else is a public page. The editor, signed in, sees the site as it is, locked or not.
  const session = request.cookies.get(SESSION_COOKIE)?.value;
  const editor = session ? Boolean(sessionExpiry(session)) : false;
  // A photo of the photography page is the one upload served to everyone (app/api/edit/media/[slug]/[name]), from a
  // shared cache that keeps it for a year. While the whole site is locked its address is closed here, in front of that
  // cache: it shows the site's own 404 page, the designed one, kept by no cache (Bernardo, Dec 26, 2026: "point it to
  // my 404 page instead since that is designed").
  if (pathname.startsWith(PHOTOS)) {
    if (editor) return NextResponse.next();
    const missing = () => NextResponse.rewrite(new URL("/404", request.url), { status: 404, headers: PRIVATE });
    // The page behind the password: its photos are for whoever gave it, and nobody else, whether the whole site is
    // locked or open (below: the password opens its own pages through the site's lock).
    if (await photosClosed()) return (await visitorIn(request)) ? NextResponse.next() : missing();
    if (await siteClosed()) return missing();
    return NextResponse.next();
  }
  // The address the locked photography page is sent to is no address of its own: asked for by name it is not found.
  if (pathname.startsWith(`/photography/${LOCKED_MARK}`)) return NextResponse.rewrite(new URL("/404", request.url), { status: 404 });
  if (!editor) {
    // A page behind the password opens with it whether the whole site is locked or not (Bernardo, Dec 27, 2026: "it
    // lets the entire site be locked but I can still send hidden and un hidden urls with the password to view just
    // that page"). So the pages he locked are looked for first, and the site's lock closes everything else.
    const roll = PHOTO_PAGE.exec(pathname);
    if (roll && (await photosClosed())) {
      // The page there asks for the password, or shows the roll to a visitor who gave it.
      const to = request.nextUrl.clone();
      to.pathname = `/photography/${LOCKED_MARK}${roll[1] ?? "1"}`;
      return NextResponse.rewrite(to, { headers: PRIVATE });
    }
    if (await siteClosed()) {
      // A locked study's own address still asks for the password. With no answer from the store it stays closed.
      const slug = /^\/work\/([^/]+)$/.exec(pathname)?.[1];
      if (slug && isSlug(slug) && (await lockedNow(slug, STORE_WAIT_MS))) {
        const to = request.nextUrl.clone();
        to.pathname = `/work/${LOCKED_MARK}${slug}`;
        return NextResponse.rewrite(to, { headers: PRIVATE });
      }
      return construction(request);
    }
    // The page has no place on an open site: a visitor who asks for it gets a real 404.
    if (pathname === CONSTRUCTION) return NextResponse.rewrite(new URL("/404", request.url), { status: 404 });
  }
  if (/^\/work\/[^/]+$/.test(pathname)) return work(pathname, request);
  return NextResponse.next();
}

/**
 * The whole site, locked from the Page menu: every public address shows Under construction until it is unlocked, a
 * hidden study's link too. Only a page behind the password (a locked study, the photography page once locked) still
 * asks for it and opens with it. The mark is in the private store, so locking needs no publish and no build, and every server
 * believes the store's last answer for SITE_MEMO_MS: a lock or an unlock reaches every visitor within that time.
 *
 * A store that doesn't answer never takes the open site down, and never opens a locked one: the last answer stands. A
 * server with no answer yet serves the site as built, and a locked study's own link still fails closed (work, below).
 */
async function siteClosed(): Promise<boolean> {
  if (site && site.until > Date.now()) return site.closed;
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const late = new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new Error(`no answer in ${SITE_WAIT_MS} ms`)), SITE_WAIT_MS);
    });
    const closed = await Promise.race([getLockedStore().siteClosed(), late]);
    site = { closed, until: Date.now() + SITE_MEMO_MS };
    return closed;
  } catch (error) {
    console.error(`proxy: can't tell whether the site is locked: ${error instanceof Error ? error.message : String(error)}`);
    return site?.closed ?? false;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * The photography page behind the password (the photography editor's "Lock this page"), believed as the site's lock is:
 * the store's last answer stands for PHOTOS_MEMO_MS, and a store that doesn't answer changes nothing.
 */
async function photosClosed(): Promise<boolean> {
  if (photos && photos.until > Date.now()) return photos.closed;
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const late = new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new Error(`no answer in ${SITE_WAIT_MS} ms`)), SITE_WAIT_MS);
    });
    const closed = await Promise.race([getLockedStore().photosClosed(), late]);
    photos = { closed, until: Date.now() + PHOTOS_MEMO_MS };
    return closed;
  } catch (error) {
    console.error(`proxy: can't tell whether photography is locked: ${error instanceof Error ? error.message : String(error)}`);
    return photos?.closed ?? false;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Whether this visitor gave the password as it is now, for a photo's own address (the page checks for itself). The
 * password's version is believed for PHOTOS_MEMO_MS, so a changed password closes the photos within that time. A store
 * that doesn't answer opens nothing.
 */
async function visitorIn(request: NextRequest): Promise<boolean> {
  const version = visitorVersion(request.cookies.get(VISITOR_COOKIE)?.value);
  if (!version) return false;
  if (!password || password.until <= Date.now()) {
    const settings = await getLockedStore().settings().catch(() => undefined);
    if (settings === undefined) return false;
    password = { version: settings?.version, until: Date.now() + PHOTOS_MEMO_MS };
  }
  return password.version === version;
}

/** Under construction, at the address that was asked for: come back later (503), kept by no cache and no search engine. */
function construction(request: NextRequest) {
  const to = request.nextUrl.clone();
  to.pathname = CONSTRUCTION;
  to.search = "";
  return NextResponse.rewrite(to, { status: 503, headers: { ...PRIVATE, "retry-after": "3600" } });
}

/**
 * With Cache Components a check inside the page runs after the prerendered shell is sent, so the status stays 200.
 * Answering here, before any rendering, is what gives an unpublished or unknown slug a real 404. A hidden study is let
 * through: its link works, it is only left out of the lists.
 *
 * A locked study is in the private store, not in the build, whether the index lists it or not. Its address goes to the
 * page under a marked name, which shows the password page or, to a visitor who gave the password, the study. Every
 * address under /work/ asks the store before the build's lists are believed, so a study locked a minute ago is closed
 * at once, while the build that still has its public page is the one answering.
 *
 * What a store that doesn't answer means depends on what this build would show without it. A page the build's own
 * lists show to everyone is served as built: the store being slow or down never takes an ordinary public study down,
 * and the cost is that a study locked since this build stays open until the store answers again or the new build is
 * live. Anything else (hidden, unknown, or a locked study the index lists) fails closed: nothing is shown.
 *
 * The minutes between a Publish and its build going live:
 * - Lock: the private copy is written before the commit, so the old build's page goes to the password page at once.
 *   The old index still ends the row in an arrow; the row asks for the password, and never 404s.
 * - Unlock: the private copy is removed once the commit has landed, and the old build has only the study's card. Its
 *   row still shows, so its address says to come back in a minute (503) until the build with the page is live, in
 *   place of a 404 or of content this build doesn't have.
 * - A locked study deleted or unpublished: the same 503 for those minutes, then the new build's 404.
 */
async function work(pathname: string, request: NextRequest) {
  const slug = pathname.split("/")[2];
  if (!built) {
    const studies = loadAllCaseStudies();
    const carded = new Set(lockedCardSlugs());
    built = {
      // A slug site.json lists as locked is never open, whatever file sits beside its card.
      open: new Set(studies.filter((study) => !offPublic(study) && !carded.has(study.slug)).map((study) => study.slug)),
      linkable: new Set(studies.filter((study) => !offSite(study)).map((study) => study.slug)),
      carded,
    };
  }
  if (isSlug(slug)) {
    const open = built.open.has(slug);
    const locked = open ? await lockedOpen(slug) : await lockedNow(slug, STORE_WAIT_MS);
    // Fail closed: a hidden or unknown slug, or one the index lists as locked, may be a locked study, so with no
    // answer nothing is shown.
    if (locked === undefined && !open) return later("This page can't be reached right now. Try again in a minute.");
    if (locked) {
      const to = request.nextUrl.clone();
      to.pathname = `/work/${LOCKED_MARK}${slug}`;
      return NextResponse.rewrite(to, { headers: PRIVATE });
    }
    // The index this build made lists it as locked, the store says it isn't, and the build has no page for it: an
    // unlock, an unpublish or a delete whose build isn't live yet.
    if (built.carded.has(slug) && !built.linkable.has(slug)) return later("This case study is being updated. Try again in a minute.");
  }
  if (built.linkable.has(slug)) return NextResponse.next();
  // A draft preview of an unpublished study. The page checks Draft Mode and the session again before showing a draft.
  if (request.cookies.has("__prerender_bypass") && sessionExpiry(request.cookies.get(SESSION_COOKIE)?.value)) {
    return NextResponse.next();
  }
  // The status is explicit: Vercel serves the prerendered /404 as a static file with 200 (next start gave 404).
  return NextResponse.rewrite(new URL("/404", request.url), { status: 404 });
}

/** Nothing to show for now, in plain words, kept by no cache. */
const later = (words: string) => new NextResponse(words, { status: 503, headers: { ...PRIVATE, "retry-after": "30" } });

/**
 * Whether a page this build shows to everyone has been locked since. A "no" is believed for OPEN_MEMO_MS; with no
 * answer in time it is undefined, and the caller serves the page as built.
 */
async function lockedOpen(slug: string): Promise<boolean | undefined> {
  if ((notLocked.get(slug) ?? 0) > Date.now()) return false;
  const locked = await lockedNow(slug, OPEN_WAIT_MS);
  if (locked === false) notLocked.set(slug, Date.now() + OPEN_MEMO_MS);
  else notLocked.delete(slug);
  return locked;
}

/** Whether the slug is locked, or undefined when the private store didn't say in time. */
async function lockedNow(slug: string, wait: number): Promise<boolean | undefined> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const late = new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new Error(`no answer in ${wait} ms`)), wait);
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

/**
 * Every page, the editor's API, and the photography page's photos (PHOTOS, above). Left out: Next's own files, the
 * other API routes, a case study's uploaded media, and the kinds of
 * file public/ and app/ hold (the icons, the fonts, the fingerprint), which the Under construction page needs too. The
 * kinds are named one by one: "anything with an extension" also let through a page's own data (PAGE_DATA, above).
 *
 * /sitemap.xml is named on its own, the one .xml that is a public address: it lists the site's pages, so while the whole
 * site is locked it answers Under construction as they do, and a signed-in editor still gets it. /robots.txt stays out:
 * it names no page, and a crawler that can't read it may stop reading the site.
 */
export const config = {
  matcher: ["/api/edit(.*)", "/media/photography/(.*)", "/sitemap.xml", "/((?!api/|_next/|media/|.*\\.(?:avif|gif|ico|jpe?g|mp4|png|svg|txt|webm|webmanifest|webp|woff2?|xml)$).*)"],
};
