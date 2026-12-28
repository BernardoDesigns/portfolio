"use client";

import { useEffect, useRef, useState } from "react";
import { subscribeTheme } from "../theme";
import { createDoor, DOOR } from "./door";
import type { Rubbing } from "./rubbing";
import type { Shards } from "./shards";

export const BUILT = "100% built. You're hired.";
/** The line before the first stroke, by what the visitor holds (Bernardo, Dec 28, 2026: "rub sounds eww"). */
export const HOW = { mouse: "Hover over the print to build it.", finger: "Swipe over the print to build it." };

/** How far the canvas reaches past the print on every side once it is built, as a part of the print's own size (.build-print[data-built] in the stylesheet). */
const ROOM = 0.15;

/**
 * The Under Construction page's words and its print. The print starts faint and is rubbed in by a pointer, a finger or
 * the Space key, the slab between the lines fills as it goes, and once it is built its pieces scatter from the pointer.
 * The print is also the way into the editor: a finger held still on it opens sign-in (door.ts).
 */
export function ConstructionStage() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const ring = useRef<HTMLSpanElement>(null);
  const hold = useRef<HTMLSpanElement>(null);
  const rubbing = useRef<Rubbing>(undefined);
  const loose = useRef<Shards>(undefined);
  const [part, setPart] = useState(0);
  const [done, setDone] = useState(false);
  const [ready, setReady] = useState(false);
  const [round, setRound] = useState(0);

  useEffect(() => {
    let gone = false;
    let end = () => {};
    void (async () => {
      const [{ createRubbing }, { createShards }, { loadMark }] = await Promise.all([import("./rubbing"), import("./shards"), import("./tint")]);
      const mark = await loadMark();
      const page = canvas.current;
      if (gone || !page) return;
      const rub = createRubbing(page, mark, {
        onBuilt: setPart,
        onDone: () => {
          // The canvas grows past the print first, so its pieces have room to scatter.
          button.current?.setAttribute("data-built", "");
          const size = 1 + 2 * ROOM;
          loose.current = createShards(page, mark, {
            rest: 1,
            place: () => ({ print: { x: (page.clientWidth * ROOM) / size, y: (page.clientHeight * ROOM) / size, height: page.clientHeight / size } }),
          });
          loose.current.fit();
          setDone(true);
        },
      });
      rubbing.current = rub;
      const fit = () => {
        if (loose.current) return loose.current.fit();
        rub.fit();
        ring.current?.style.setProperty("--ring", `${rub.size()}px`);
      };
      // Drawn before the still print is hidden, so there is no empty frame between them, and a key pressed at once inks.
      fit();
      const sized = new ResizeObserver(fit);
      sized.observe(page);
      const unsubscribe = subscribeTheme(fit);
      end = () => {
        sized.disconnect();
        unsubscribe();
        rub.stop();
        loose.current?.stop();
        rubbing.current = undefined;
        loose.current = undefined;
      };
      setReady(true);
    })().catch(() => {
      // No picture or no script file: the words and the still print stand as they are.
    });
    return () => {
      gone = true;
      end();
    };
  }, [round]);

  // The door needs none of the print's script files, so it is there even when they are not. Assign, as the edit
  // shortcut does, so Back returns to this page.
  useEffect(() => {
    if (!button.current || !hold.current) return;
    return createDoor(button.current, hold.current, () => location.assign(DOOR.to));
  }, []);

  const over = (event: React.PointerEvent) => {
    const box = event.currentTarget.getBoundingClientRect();
    ring.current?.style.setProperty("translate", `${event.clientX - box.left}px ${event.clientY - box.top}px`);
    if (loose.current) return loose.current.move(event);
    // Every point the pointer passed since the last frame, so a fast stroke stays a curve.
    const points = event.nativeEvent.getCoalescedEvents?.() ?? [];
    for (const point of points.length ? points : [event]) rubbing.current?.rub(point);
  };
  const off = () => {
    rubbing.current?.lift();
    loose.current?.leave();
  };
  const again = () => {
    button.current?.removeAttribute("data-built");
    button.current?.focus({ preventScroll: true });
    setPart(0);
    setDone(false);
    setRound(round + 1);
  };

  return (
    <main className="build-room" data-ready={ready ? "" : undefined}>
      <div className="build-words">
        <h1>Site under construction</h1>
        <div className="build-slab" aria-hidden="true">
          <i style={{ transform: `scaleX(${part})` }} />
        </div>
        <p className="build-soon">Be back soon</p>
        <p className="build-line">
          {/* Said once, at the end: a count read out at every stroke would never stop talking. */}
          <span>
            {done ? (
              BUILT
            ) : part ? (
              `${Math.min(99, Math.round(part * 100))}% built`
            ) : (
              <>
                {/* A mouse hovers and a finger swipes: one of the two shows (.build-how in the stylesheet). */}
                <span className="build-how" data-for="mouse">
                  {HOW.mouse}
                </span>
                <span className="build-how" data-for="finger">
                  {HOW.finger}
                </span>
              </>
            )}
          </span>
          {done ? (
            <button type="button" className="btn build-again" onClick={again}>
              Start over
            </button>
          ) : null}
        </p>
        <p className="sr-only" role="status">
          {done ? BUILT : ""}
        </p>
      </div>
      <button
        ref={button}
        type="button"
        className="build-print"
        aria-label="Ink a little more of the fingerprint"
        onPointerDown={(event) => {
          rubbing.current?.lift();
          over(event);
        }}
        onPointerMove={over}
        onPointerLeave={off}
        onPointerCancel={off}
        onClick={(event) => !event.detail && !done && rubbing.current?.band()}
      >
        <span className="oops-mark" aria-hidden="true" />
        <canvas key={round} ref={canvas} aria-hidden="true" />
        <span ref={ring} className="build-ring" aria-hidden="true" />
        <span ref={hold} className="build-hold" aria-hidden="true" />
      </button>
    </main>
  );
}
