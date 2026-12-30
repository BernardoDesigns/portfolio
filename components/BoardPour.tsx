"use client";

import { useEffect, useLayoutEffect, useRef, type CSSProperties } from "react";
import { BOARDS, pourOrder } from "./board-pour";
import { CASE_OPEN } from "./case-transition";

/** Where the last press landed, across the window. A keyboard's press has no place of its own: it takes its link's middle. */
let pressedAt: number | null = null;

/** Whether a navigation typed case-open is drawing right now. A browser with no such navigation answers no. */
function caseOpening() {
  try {
    return document.documentElement.matches(`:root:active-view-transition-type(${CASE_OPEN})`);
  } catch {
    return false;
  }
}

/**
 * Starts the pour, when a study is opening from a row and the visitor has not asked for less motion: each board gets
 * its turn, nearest the press first, and the page is marked so the stylesheet pours them (app/globals.css, "The board
 * pour"). BoardPour takes the mark off when the last board has dried.
 */
function pour() {
  const layer = document.querySelector<HTMLElement>(".pour");
  if (!layer || !caseOpening() || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const boards = Array.from(layer.children) as HTMLElement[];
  const middles = boards.map((board) => {
    const box = board.getBoundingClientRect();
    return box.left + box.width / 2;
  });
  const turns = pourOrder(middles, pressedAt ?? innerWidth / 2);
  boards.forEach((board, k) => board.style.setProperty("--turn", String(turns[k])));
  // A pour that is still running starts over from the top.
  const root = document.documentElement;
  delete root.dataset.pouring;
  void layer.offsetWidth;
  root.dataset.pouring = "";
}

/**
 * The pour's layer, beside the seams and under the page: 14 boards, one for each of the 12 columns and one for each
 * gutter, as on the phone menu. They show only while a pour runs. This also keeps the place of the last press, and
 * takes the mark off the page when the pour is over.
 */
export function BoardPour() {
  const layer = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const boards = layer.current;
    if (!boards) return;
    const press = (event: MouseEvent) => {
      const link = event.target instanceof Element ? event.target.closest("a") : null;
      if (!link) return;
      const box = link.getBoundingClientRect();
      pressedAt = event.detail === 0 ? box.left + box.width / 2 : event.clientX;
    };
    // Over once a board has dried and nothing on the layer is still moving.
    const dry = (event: AnimationEvent) => {
      if (event.animationName !== "board-dry") return;
      if (boards.getAnimations({ subtree: true }).some((move) => move.playState !== "finished")) return;
      delete document.documentElement.dataset.pouring;
    };
    document.addEventListener("click", press, true);
    boards.addEventListener("animationend", dry);
    return () => {
      document.removeEventListener("click", press, true);
      boards.removeEventListener("animationend", dry);
      delete document.documentElement.dataset.pouring;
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
