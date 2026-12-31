/**
 * Edit mode opens where the page was (Bernardo, Dec 30, 2026: "when I am in scroll down a page and enter edit mode I
 * want my scroll position to be tracked so it doesnt send me back up to the page"). The way in is a page load, and so
 * is the way out, so the place is kept across it: how far down the page was, written as the load starts and read once
 * by the page it was written for. Imports nothing: every public page ships it with the edit shortcut.
 */

const KEY = "edit-place";
/** A place older than this is not used: time enough for the sign-in dialog, not for another visit. */
const FRESH = 2 * 60 * 1000;
/** How long the page is given to grow tall enough for the place. */
const HOLD = 4000;

export type Place = { to: string; y: number; at: number };

const path = (to: string) => to.replace(/[?#].*$/, "").replace(/(.)\/$/, "$1");

/**
 * The editor that draws this public page as it is, block for block, so the same distance down is the same place: a
 * case study's, and the photography page's first page. None for any other page. Home is left out on purpose: the public
 * home scrolls through its opening story for two screens and more, and its editor holds the story still, so the same
 * distance down is somewhere else.
 */
export function twinEditor(pathname: string): string | null {
  const at = path(pathname);
  const slug = /^\/work\/([a-z0-9-]+)$/.exec(at)?.[1];
  return slug ? `/edit/work/${slug}` : at === "/photography" ? "/edit/photography" : null;
}

/** No place waits: a way in that keeps none must not find an old one. */
export function forgetPlace(): void {
  try {
    sessionStorage.removeItem(KEY);
  } catch {}
}

/** Called as the load to `to` starts: keeps how far down `view` is. At the top there is nothing to keep. */
export function keepPlace(to: string, view: Pick<Window, "scrollY"> = window, now = Date.now()): void {
  try {
    if (view.scrollY < 1) sessionStorage.removeItem(KEY);
    else sessionStorage.setItem(KEY, JSON.stringify({ to: path(to), y: Math.round(view.scrollY), at: now } satisfies Place));
  } catch {}
}

/**
 * On the way from `from` to `to`, one of them a public page and the other its own editor: the place is kept for `to`.
 * Any other way in or out (home, the index, a link to another page) keeps none and forgets an old one.
 */
export function keepPlaceBetween(from: string, to: string, view: Pick<Window, "scrollY"> = window, now = Date.now()): void {
  const twins = twinEditor(from) === path(to) || twinEditor(to) === path(from);
  if (twins) keepPlace(to, view, now);
  else forgetPlace();
}

/** The place kept for this page, read once. None when it was kept for another page, or too long ago. */
export function takePlace(pathname: string, now = Date.now()): number | null {
  try {
    const kept = sessionStorage.getItem(KEY);
    if (!kept) return null;
    const place = JSON.parse(kept) as Partial<Place>;
    if (place.to !== path(pathname)) return null;
    sessionStorage.removeItem(KEY);
    return typeof place.y === "number" && place.y > 0 && typeof place.at === "number" && now - place.at < FRESH ? place.y : null;
  } catch {
    return null;
  }
}

/**
 * Puts `view` at `y`, and keeps trying until it gets there: as the page opens it is not yet tall enough, and the place
 * asked for does not exist. Once there it lets go, and the place is his. It also lets go the moment he scrolls,
 * presses a key or touches the page, and after a few seconds either way. Answers with a way to let go.
 */
export function holdPlace(view: Window, y: number): () => void {
  const there = () => Math.abs(view.scrollY - y) < 1;
  const put = () => view.scrollTo({ top: y, behavior: "instant" });
  put();
  // Looked at again a few times a second, not on a resize: the page grows inside a root that stays the window's size.
  const again = view.setInterval(() => {
    if (there()) return release();
    put();
  }, 100);
  const mine = ["wheel", "touchstart", "keydown", "pointerdown"] as const;
  const timer = view.setTimeout(() => release(), HOLD);
  function release() {
    view.clearInterval(again);
    view.clearTimeout(timer);
    for (const type of mine) view.removeEventListener(type, release, true);
  }
  for (const type of mine) view.addEventListener(type, release, { capture: true, passive: true });
  return release;
}
