import type { IndexPreview } from "./index-previews";

/** Bernardo's picked dot (Dec 13, 2026): 48px, 50ms lag, "Scroll" label, progress ring, small once the story ends. */
export const DOT = { size: 48, small: 14, lag: 0.05 } as const;

/**
 * Bernardo's picks (Dec 22, 2026): on the pointer, after a pause. `dwell` is how long the pointer rests on a row before
 * the window opens, so a quick pass over the list only shows the button. `button` is the dot stretched over a row, and
 * `pad` the room between it and the window's corner. globals.css draws the same button size.
 */
export const PREVIEW = { dwell: 200, pad: 16, button: { width: 136, height: 36 }, edge: 12 } as const;

/**
 * Over a locked study's row the button reads "Click to enter password" (Bernardo, Dec 24, 2026): the same pill, as
 * wide as its longer words need with the same air at each end (23 letters of the 12px mono, and 21px a side).
 * globals.css draws the same width.
 */
export const PASSWORD_BUTTON = { width: 208, height: 36 } as const;

const { pad, button, edge } = PREVIEW;
/** From the pointer to the window's near side, when nothing pushes it: the button sits in the window's corner. */
const reach = { x: pad + button.width / 2, y: pad + button.height / 2 };
/** The same reach sideways, for a button `wide` px wide. */
const reachOf = (wide: number) => pad + wide / 2;

/** Whether a row is a locked study's: its link carries data-locked (IndexRow). */
export const isLocked = (row: Element | null) => row?.hasAttribute("data-locked") ?? false;
/** The words the button says over a row, as the dot's data-way: a locked row asks for the password. */
export const wayOf = (row: Element | null) => (isLocked(row) ? "password" : "open");
/** How wide the button is over a row. */
export const buttonWidth = (row: Element | null) => (isLocked(row) ? PASSWORD_BUTTON.width : button.width);

/** The dot's place for a pointer at `x`: held in from the window's sides, so the whole button (`wide` px) always shows. */
export const holdIn = (x: number, view: number, wide: number = button.width) => Math.min(Math.max(x, edge + reachOf(wide)), view - edge - reachOf(wide));

/** Where the button sits on a row that nothing points at (the keyboard, reduced motion): right of the titles. */
export function seatAt(row: Element) {
  const box = row.getBoundingClientRect();
  return { x: holdIn(box.left + box.width * 0.62, document.documentElement.clientWidth, buttonWidth(row)), y: box.top + box.height / 2 };
}

/** The window's left side, from the pointer: the button (`wide` px) in its left corner, slid left as far as the screen asks. */
export const leftOf = (x: number, width: number, view: number, wide: number = button.width) =>
  Math.max(reachOf(wide) - width, Math.min(-reachOf(wide), view - edge - width - x));

/**
 * The button's height on the screen for a pointer at `y`. The button is always at the window's foot (Bernardo, Dec 23,
 * 2026), so the window needs its whole height above it: near the top of the screen the button is held down that far, and
 * near the bottom it is held up. A row that has scrolled off takes its button along.
 */
export function holdDown(y: number, height: number, view: number) {
  if (y < 0 || y > view) return y;
  return Math.min(Math.max(y, edge + height - reach.y), view - edge - reach.y);
}

/** Whether the button is held so far off the pointer that the regular pointer has to come back to show the place. */
export const isApart = (held: number, y: number) => Math.abs(held - y) > button.height / 2;

/**
 * The window behind the dot. `ScrollDot` moves it with the dot and says which row the pointer is on; this fills it,
 * measures it and opens it. The stylesheet does the moving. `onOpen` runs when the pause is over: from then on `hold` may
 * hold the button off the pointer.
 */
export function previewWindow(el: HTMLElement, previews: IndexPreview[], onOpen: () => void) {
  const byHref = new Map(previews.map((preview) => [preview.href, preview]));
  const copy = el.querySelector<HTMLElement>(".home-preview-copy")!;
  const [labels, meta, title, summary] = copy.children;
  let row: Element | null = null,
    x = 0,
    height = 0,
    timer = 0;

  const slide = () => el.style.setProperty("--left", `${leftOf(x, copy.offsetWidth, document.documentElement.clientWidth, buttonWidth(row))}px`);
  const isOpen = () => el.dataset.open === "on";

  return {
    /** The dot's place, on every move: near the right side the window slides left under it. */
    move(at: number) {
      if (at === x) return;
      x = at;
      if (row) slide();
    },
    /** Where the button goes for a pointer at `y`: on it, until the open window needs the room. */
    hold: (y: number) => (isOpen() ? holdDown(y, height, innerHeight) : y),
    /** On a row, or off all of them with null. `now` skips the pause: a key press or reduced motion asked for it. */
    over(next: Element | null, now = false) {
      if (next === row) return;
      row = next;
      clearTimeout(timer);
      const preview = next && byHref.get(next.getAttribute("href") ?? "");
      if (!next || !preview) {
        delete el.dataset.open;
        delete el.dataset.row;
        delete el.dataset.way;
        return;
      }
      const swap = isOpen();
      // Closed, the box goes behind the button at once: nothing of it shows, so nothing of it should travel.
      if (!swap) el.dataset.snap = "";
      // Empty, the labels' line takes no room (app/globals.css).
      labels.textContent = preview.labels ?? "";
      meta.textContent = preview.meta;
      title.textContent = preview.title;
      summary.textContent = preview.summary;
      el.dataset.row = "on";
      // The closed box is the button's own, so it is as wide as the button over this row.
      el.dataset.way = wayOf(next);
      height = copy.offsetHeight;
      el.style.setProperty("--top", `${reach.y - height}px`);
      el.style.setProperty("--height", `${height}px`);
      slide();
      if (swap) return;
      void el.offsetWidth;
      delete el.dataset.snap;
      if (now) el.dataset.open = "on";
      else
        timer = window.setTimeout(() => {
          el.dataset.open = "on";
          onOpen();
        }, PREVIEW.dwell);
    },
    /** Shut at once. The page may only be hidden behind the study it opened, and comes back with the same elements. */
    stop() {
      clearTimeout(timer);
      row = null;
      delete el.dataset.open;
      delete el.dataset.row;
      delete el.dataset.way;
    },
  };
}
