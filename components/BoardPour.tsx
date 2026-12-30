"use client";

import { useEffect, useLayoutEffect, useRef, type CSSProperties } from "react";
import { BOARDS, pourOrder } from "./board-pour";
import { CASE_OPEN } from "./case-transition";

/**
 * Where the last press landed, as a share of its window's width (0 its left edge, 1 its right). A keyboard's press has
 * no place of its own: it takes its link's middle. A share, because in edit mode the press and the pour are in two
 * documents that may differ in width. It is kept on the window, under a key of its own, and not in this module: the
 * editor's bundle holds a second copy of this file, and the two must read the same press.
 */
const PRESS = Symbol.for("board-pour.press");
type Pressed = { [PRESS]?: number };

/** The last press in this window or, in edit mode, in its canvas: a share of the width, or null before any. */
export const lastPress = (): number | null => (typeof window === "undefined" ? null : ((window as Pressed)[PRESS] ?? null));

/** How long a pour waits for its page to be ready, in ms: the time edit mode's header takes to play in. */
const POUR_WAIT = 1500;

/** Whether a navigation typed case-open is drawing right now. A browser with no such navigation answers no. */
function caseOpening() {
  try {
    return document.documentElement.matches(`:root:active-view-transition-type(${CASE_OPEN})`);
  } catch {
    return false;
  }
}

/**
 * Pours the boards of `page`, unless it has none or the visitor has asked for less motion: each board gets its turn,
 * nearest the press first, and the page is marked so the stylesheet pours them (app/globals.css, "The board pour").
 * BoardPour takes the mark off when the last board has dried. `at` is the press, as a share of the window's width.
 */
export function pourIn(page: Document, at: number | null, until = performance.now() + POUR_WAIT) {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  // Edit mode's canvas can be asked before it has drawn its page, a size or its stylesheet: the boards have no places
  // yet, so it waits a frame for them, for as long as the header takes to play in and no longer.
  const view = page.defaultView ?? window;
  const layer = page.querySelector<HTMLElement>(".pour");
  const { left, width } = layer?.getBoundingClientRect() ?? { left: 0, width: 0 };
  if (!layer || !width || view.getComputedStyle(layer).position !== "fixed") {
    if (performance.now() < until) view.requestAnimationFrame(() => pourIn(page, at, until));
    return;
  }
  const boards = Array.from(layer.children) as HTMLElement[];
  const middles = boards.map((board) => {
    const box = board.getBoundingClientRect();
    return box.left + box.width / 2;
  });
  const turns = pourOrder(middles, left + (at ?? 0.5) * width);
  boards.forEach((board, k) => board.style.setProperty("--turn", String(turns[k])));
  // A pour that is still running starts over from the top.
  const root = page.documentElement;
  delete root.dataset.pouring;
  void layer.offsetWidth;
  root.dataset.pouring = "";
}

/** On the public site: the pour starts only while a study is opening from a row. */
function pour() {
  if (caseOpening()) pourIn(document, lastPress());
}

/**
 * The pour's layer, beside the seams and under the page: 14 boards, one for each of the 12 columns and one for each
 * gutter, as on the phone menu. They show only while a pour runs. This also keeps the place of the last press, and
 * takes the mark off the page when the pour is over. It works on the document it is drawn in, which in edit mode can
 * be the canvas's own.
 */
export function BoardPour() {
  const layer = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const boards = layer.current;
    if (!boards) return;
    const page = boards.ownerDocument;
    const press = (event: MouseEvent) => {
      const target = event.target as Element | null;
      const link = target?.closest?.("a");
      const width = page.documentElement.clientWidth;
      if (!link || !width) return;
      const box = link.getBoundingClientRect();
      // On the editor's own window, also for a press in its canvas: that is where the editor reads it.
      (window as Pressed)[PRESS] = (event.detail === 0 ? box.left + box.width / 2 : event.clientX) / width;
    };
    // Over once a board has dried and nothing on the layer is still moving.
    const dry = (event: AnimationEvent) => {
      if (event.animationName !== "board-dry") return;
      if (boards.getAnimations({ subtree: true }).some((move) => move.playState !== "finished")) return;
      delete page.documentElement.dataset.pouring;
    };
    // On the window, which hears a click before the document does: React listens on the document, and the editor's
    // rows read the press from inside its handler.
    const view = page.defaultView ?? window;
    view.addEventListener("click", press, true);
    boards.addEventListener("animationend", dry);
    return () => {
      view.removeEventListener("click", press, true);
      boards.removeEventListener("animationend", dry);
      delete page.documentElement.dataset.pouring;
    };
  }, []);
  return (
    <div ref={layer} className="pour" aria-hidden="true">
      {Array.from({ length: BOARDS }, (_, k) => (
        <i key={k} style={{ "--board": k } as CSSProperties} />
      ))}
    </div>
  );
}

/** Mounted with a case study: the pour starts in the same frame the study takes the old page's place. */
export function PourStart({ slug }: { slug: string }) {
  useLayoutEffect(pour, [slug]);
  return null;
}
