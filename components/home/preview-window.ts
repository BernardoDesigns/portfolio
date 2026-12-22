import type { IndexPreview } from "./index-previews";

/** Bernardo's picked dot (Dec 13, 2026): 48px, 50ms lag, "Scroll" label, progress ring, small once the story ends. */
export const DOT = { size: 48, small: 14, lag: 0.05 } as const;

/**
 * Bernardo's picks (Dec 22, 2026): on the pointer, after a pause. `dwell` is how long the pointer rests on a row before
 * the window opens, so a quick pass over the list only shows the button. `button` is the dot stretched over a row, and
 * `pad` the room between it and the window's corner. globals.css draws the same button size.
 */
export const PREVIEW = { dwell: 200, pad: 16, button: { width: 136, height: 36 }, edge: 12 } as const;

const { pad, button, edge } = PREVIEW;
/** From the pointer to the window's near side, when nothing pushes it: the button sits in the window's corner. */
const reach = { x: pad + button.width / 2, y: pad + button.height / 2 };

/** The dot's place for a pointer at `x`: held in from the window's sides, so the whole button always shows. */
export const holdIn = (x: number, view: number) => Math.min(Math.max(x, edge + reach.x), view - edge - reach.x);

/** Where the button sits on a row that nothing points at (the keyboard, reduced motion): right of the titles. */
export function seatAt(row: Element) {
  const box = row.getBoundingClientRect();
  return { x: holdIn(box.left + box.width * 0.62, document.documentElement.clientWidth), y: box.top + box.height / 2 };
}

/** The window's left side, from the pointer: the button in its left corner, slid left as far as the screen asks. */
export const leftOf = (x: number, width: number, view: number) => Math.max(reach.x - width, Math.min(-reach.x, view - edge - width - x));

/** Whether the window hangs up from the pointer: only when it does not fit under it, and has more room over it. */
export function hangsUp(y: number, height: number, view: number) {
  const under = view - edge - (y - reach.y);
  const over = y + reach.y - edge;
  return under < height && over > under;
}

/**
 * The window behind the dot. `ScrollDot` moves it with the dot and says which row the pointer is on; this fills it,
 * measures it and opens it. The stylesheet does the moving.
 */
export function previewWindow(el: HTMLElement, previews: IndexPreview[]) {
  const byHref = new Map(previews.map((preview) => [preview.href, preview]));
  const copy = el.querySelector<HTMLElement>(".home-preview-copy")!;
  const [meta, title, summary] = copy.children;
  let row: Element | null = null,
    x = 0,
    timer = 0;

  const slide = () => el.style.setProperty("--left", `${leftOf(x, copy.offsetWidth, document.documentElement.clientWidth)}px`);
  const isOpen = () => el.dataset.open === "on";

  return {
    /** The dot's place, on every move: near the right side the window slides left under it. */
    move(at: number) {
      if (at === x) return;
      x = at;
      if (row) slide();
    },
    /** On a row, or off all of them with null. `now` skips the pause: a key press or reduced motion asked for it. */
    over(next: Element | null, now = false) {
      if (next === row) return;
      row = next;
      clearTimeout(timer);
      const preview = next && byHref.get(next.getAttribute("href") ?? "");
      if (!next || !preview) {
        delete el.dataset.open;
        delete el.dataset.row;
        return;
      }
      const swap = isOpen();
      // Closed, the box goes behind the button at once: nothing of it shows, so nothing of it should travel.
      if (!swap) el.dataset.snap = "";
      meta.textContent = preview.meta;
      title.textContent = preview.title;
      summary.textContent = preview.summary;
      el.dataset.row = "on";
      const box = next.getBoundingClientRect();
      const height = copy.offsetHeight;
      const up = hangsUp(box.top + box.height / 2, height, innerHeight);
      el.dataset.up = up ? "on" : "";
      el.style.setProperty("--top", `${up ? reach.y - height : -reach.y}px`);
      el.style.setProperty("--height", `${height}px`);
      slide();
      if (swap) return;
      void el.offsetWidth;
      delete el.dataset.snap;
      if (now) el.dataset.open = "on";
      else timer = window.setTimeout(() => (el.dataset.open = "on"), PREVIEW.dwell);
    },
    /** Shut at once. The page may only be hidden behind the study it opened, and comes back with the same elements. */
    stop() {
      clearTimeout(timer);
      row = null;
      delete el.dataset.open;
      delete el.dataset.row;
    },
  };
}
