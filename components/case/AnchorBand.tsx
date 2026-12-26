"use client";

import { useEffect, useRef, type ComponentProps } from "react";
import { thickAt, turnAt, turning } from "./louvre";

type Fin = { el: HTMLElement; x: number; thick: number; turn: number };

/** How far from the pointer the fins turn, in fins: 2.2 columns to each side, and 3 on a phone, which shows half of them. */
const REACH = 8.8;
const REACH_PHONE = 6;
/** How far a finger goes sideways before the fins follow it, so a scroll that starts on the band leaves them alone. */
const SIDEWAYS = 6;

/** Sets a fin's thickness, which its place follows (app/globals.css). Not a scale: the browser rounds a 1.5px fin to whole pixels, and scaling it up scales the rounding too. */
function show(fin: Fin, room: number) {
  if (fin.turn === 0) fin.el.style.removeProperty("--anchor-thick");
  else fin.el.style.setProperty("--anchor-thick", `${thickAt(fin.thick, room, fin.turn).toFixed(2)}px`);
}

/** The fins that are drawn at this width, where each one stands, and the room between two, with none turned. Read once on the way in. */
function measure(band: HTMLElement): { fins: Fin[]; room: number } {
  const fins: Fin[] = [];
  for (const el of band.querySelectorAll<HTMLElement>(":scope > span")) {
    // A phone doesn't draw every fin.
    const { display, left, width } = getComputedStyle(el);
    const thick = parseFloat(width);
    if (display !== "none") fins.push({ el, x: parseFloat(left) + thick / 2, thick, turn: 0 });
  }
  return { fins, room: fins.length > 1 ? fins[1].x - fins[0].x : 0 };
}

/**
 * The header anchor's band, which turns its fins over around the pointer (louvre.ts). It sets each near fin's
 * thickness, which leaves the drawing's own `transform` alone, and runs only while something is turning. A finger drawn sideways
 * does the same; a scroll up or down does nothing. Under reduced motion the band stands still.
 */
export function AnchorBand(props: ComponentProps<"div">) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const band = ref.current;
    if (!band) return;
    let fins: Fin[] = [];
    let room = 0;
    let x: number | null = null;
    let finger: { x: number; y: number } | null = null;
    let frame = 0;
    let last = 0;

    const step = (now: number) => {
      const ms = Math.min(50, now - last);
      last = now;
      const reach = room * (fins.length < band.querySelectorAll(":scope > span").length ? REACH_PHONE : REACH);
      let busy = false;
      for (const fin of fins) {
        const goal = x === null ? 0 : turnAt(fin.x - x, reach);
        if (fin.turn === goal) continue;
        fin.turn = turning(fin.turn, goal, ms);
        show(fin, room);
        if (fin.turn !== goal) busy = true;
      }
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
      if (x === null) {
        // The window may have changed size since. A fin still turning back carries on from where it is.
        const was = new Map(fins.map((fin) => [fin.el, fin.turn]));
        for (const fin of fins) fin.el.style.removeProperty("--anchor-thick");
        ({ fins, room } = measure(band));
        for (const fin of fins) {
          fin.turn = was.get(fin.el) ?? 0;
          show(fin, room);
        }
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
      band.removeEventListener("pointerdown", down);
      band.removeEventListener("pointermove", move);
      band.removeEventListener("pointerleave", leave);
      band.removeEventListener("pointercancel", leave);
    };
  }, []);

  return <div {...props} ref={ref} />;
}
