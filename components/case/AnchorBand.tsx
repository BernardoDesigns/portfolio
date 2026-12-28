"use client";

import { useEffect, useRef, type ComponentProps } from "react";
import { GAP, outline, turnAt, turning } from "./louvre";

type Line = { el: HTMLElement; left: number; top: number; width: number; thick: number };

/** How far from the pointer the lines turn, in columns to each side, and on a phone, whose columns are narrow. */
const REACH = 2.2;
const REACH_PHONE = 3;
const COLUMNS = 12;
const PHONE = 700;
/** How far a finger goes sideways before the lines follow it, so a scroll that starts on the band leaves them alone. */
const SIDEWAYS = 6;

/** Puts a line back as the stylesheet draws it. */
function rest({ style }: HTMLElement) {
  style.clipPath = style.top = style.height = "";
}

/** The lines at rest, the room from one to the next, and how far the pointer reaches. Read once on the way in. */
function measure(band: HTMLElement) {
  const all = [...band.querySelectorAll<HTMLElement>(":scope > span")];
  all.forEach(rest);
  const lines: Line[] = all.map((el) => ({ el, left: el.offsetLeft, top: el.offsetTop, width: el.offsetWidth, thick: el.offsetHeight }));
  // What the slab and the ground line leave, shared by the lines.
  const rules = [".case-anchor-slab", ".case-anchor-foot"].reduce((sum, rule) => sum + (band.querySelector<HTMLElement>(rule)?.offsetHeight ?? 0), 0);
  const room = lines.length ? (band.offsetHeight - rules) / lines.length : 0;
  const reach = ((band.parentElement?.clientWidth ?? 0) / COLUMNS) * (band.offsetWidth < PHONE ? REACH_PHONE : REACH);
  return { lines, reach, room, width: band.offsetWidth };
}

/**
 * The header anchor's band, which turns its lines over around the pointer (louvre.ts). It cuts each line to its new
 * outline (the stylesheet's drawing holds its own cut only until it is done), and runs only while something is turning. A finger drawn
 * sideways does the same; a scroll up or down does nothing. Under reduced motion the band stands still.
 */
export function AnchorBand(props: ComponentProps<"div">) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const band = ref.current;
    if (!band) return;
    let lines: Line[] = [];
    let reach = 0;
    let room = 0;
    /** How far over the lines are turned, at every GAP px across the band. All the lines turn alike. */
    let turns: number[] = [];
    let x: number | null = null;
    let finger: { x: number; y: number } | null = null;
    let frame = 0;
    let last = 0;

    const show = () => {
      const pad = Math.ceil(room / 2);
      for (const line of lines) {
        const cut = outline(line, turns, room, pad);
        if (cut === null) rest(line.el);
        else Object.assign(line.el.style, { top: `${line.top - pad}px`, height: `${line.thick + 2 * pad}px`, clipPath: cut });
      }
    };
    const step = (now: number) => {
      const ms = Math.min(50, now - last);
      last = now;
      let busy = false;
      turns = turns.map((turn, n) => {
        const goal = x === null ? 0 : turnAt(n * GAP - x, reach);
        const next = turn === goal ? goal : turning(turn, goal, ms);
        if (next !== goal) busy = true;
        return next;
      });
      show();
      frame = busy ? requestAnimationFrame(step) : 0;
    };
    const wake = () => {
      if (frame) return;
      last = performance.now();
      frame = requestAnimationFrame(step);
    };

    const down = (event: PointerEvent) => {
      finger = { x: event.clientX, y: event.clientY };
    };
    const move = (event: PointerEvent) => {
      if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      if (event.pointerType === "touch" && x === null) {
        if (!finger) return;
        const across = Math.abs(event.clientX - finger.x);
        if (across < SIDEWAYS || across < Math.abs(event.clientY - finger.y)) return;
      }
      // While the stylesheet is still drawing the band its cut wins over this one, and a line made taller for a cut it
      // does not get would stand as a block: the pointer waits for the drawing. Once drawn, the band has no animation.
      if (x === null && band.getAnimations({ subtree: true }).length) return;
      if (x === null) {
        // The window may have changed size since. A line still turning back carries on from where it is.
        const now = measure(band);
        ({ lines, reach, room } = now);
        turns = Array.from({ length: Math.ceil(now.width / GAP) + 1 }, (_, n) => turns[n] ?? 0);
        show();
      }
      x = event.clientX - band.getBoundingClientRect().left;
      wake();
    };
    const leave = () => {
      finger = null;
      if (x === null) return;
      x = null;
      wake();
    };

    band.addEventListener("pointerdown", down);
    band.addEventListener("pointermove", move);
    band.addEventListener("pointerleave", leave);
    band.addEventListener("pointercancel", leave);
    return () => {
      cancelAnimationFrame(frame);
      // A page kept for the way Back is drawn again when it returns: no line may come back taller, cut for a pointer
      // that has gone.
      lines.forEach((line) => rest(line.el));
      band.removeEventListener("pointerdown", down);
      band.removeEventListener("pointermove", move);
      band.removeEventListener("pointerleave", leave);
      band.removeEventListener("pointercancel", leave);
    };
  }, []);

  return <div {...props} ref={ref} />;
}
