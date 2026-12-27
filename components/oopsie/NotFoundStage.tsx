"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { subscribeTheme } from "../theme";
import type { Shards } from "./shards";

/** How strong the print is behind the words. */
const REST = 0.16;

/**
 * The 404 page's room: the words over the fingerprint. The print's ridges scatter from the pointer and close up again,
 * and a press anywhere in the room gathers the same pieces into 404, where the words stood, or sends them home.
 *
 * Next sends this file with every page of the site, because any page can be not found. So it holds only the words and
 * the still print, and the moving one is fetched when this page is on screen.
 */
export type StageWords = {
  /** The second word of the headline, under Oopsie. */
  second: string;
  line: string;
  /** What a press gathers the print's pieces into. */
  word: string;
  /** The way on: a link in the button's shape. `plain` loads the address whole, for a page with no script of its own. */
  way: { href: string; label: string; plain?: boolean };
};

const NOT_FOUND: StageWords = { second: "Not found", line: "This page slipped through my fingers.", word: "404", way: { href: "/", label: "Back to home" } };

export function NotFoundStage({ second = NOT_FOUND.second, line = NOT_FOUND.line, word = NOT_FOUND.word, way = NOT_FOUND.way }: Partial<StageWords>) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const still = useRef<HTMLDivElement>(null);
  const words = useRef<HTMLHeadingElement>(null);
  const toy = useRef<Shards>(undefined);
  const [ready, setReady] = useState(false);
  const [gathered, setGathered] = useState(false);

  useEffect(() => {
    const away = new AbortController();
    const { signal } = away;
    void (async () => {
      const [{ createShards }, { loadMark }] = await Promise.all([import("./shards"), import("./tint")]);
      const mark = await loadMark();
      await document.fonts.ready;
      const page = canvas.current;
      if (signal.aborted || !page) return;
      const inPage = (element: HTMLElement) => {
        const [box, origin] = [element.getBoundingClientRect(), page.getBoundingClientRect()];
        return { x: box.left - origin.left, y: box.top - origin.top, width: box.width, height: box.height };
      };
      const shards = createShards(page, mark, {
        word,
        rest: REST,
        // The moving print stands exactly where the still one does.
        place: () => ({ print: inPage(still.current!), word: inPage(words.current!) }),
      });
      // Drawn before the still print is hidden, so there is no empty frame between them.
      shards.fit();
      toy.current = shards;
      const sized = new ResizeObserver(() => shards.fit());
      sized.observe(page);
      const unsubscribe = subscribeTheme(shards.fit);
      addEventListener("pointermove", shards.move, { signal });
      addEventListener("pointerdown", shards.move, { signal });
      addEventListener("pointerup", (event) => event.pointerType !== "mouse" && shards.leave(), { signal });
      addEventListener("pointercancel", shards.leave, { signal });
      document.documentElement.addEventListener("pointerleave", shards.leave, { signal });
      signal.addEventListener("abort", () => {
        sized.disconnect();
        unsubscribe();
        shards.stop();
        toy.current = undefined;
      });
      setReady(true);
    })().catch(() => {
      // No picture or no script file: the still print and the words are the whole page, and they are there already.
    });
    return () => away.abort();
  }, [word]);

  const press = (event: React.MouseEvent) => {
    if (!toy.current || (event.target as Element).closest("a")) return;
    // A key's click has no place on the page, so the word spreads from the middle.
    toy.current.gather(!gathered, event.detail ? event : undefined);
    setGathered(!gathered);
  };

  return (
    <>
      <canvas ref={canvas} className="oops-canvas" aria-hidden="true" />
      <main className="oops-room" data-ready={ready ? "" : undefined} data-gathered={gathered ? "" : undefined} onClick={press}>
        <div ref={still} className="oops-mark" aria-hidden="true" />
        <h1 ref={words}>
          <span>Oopsie</span> <span>{second}</span>
        </h1>
        <p className="oops-line">{line}</p>
        <div className="oops-ways">
          {way.plain ? (
            <a href={way.href} className="btn">
              {way.label}
            </a>
          ) : (
            <Link href={way.href} className="btn">
              {way.label}
            </Link>
          )}
          <button type="button" className="oops-press" aria-pressed={gathered}>
            {gathered ? "Put it back" : "Press the print"}
          </button>
        </div>
      </main>
    </>
  );
}
