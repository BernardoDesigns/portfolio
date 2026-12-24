"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { KEYS_IDLE } from "@/lib/shortcut/keyboard-look";
import { GLIDE, glide, stopGlide } from "./glide";
import type { IndexPreview } from "./index-previews";
import { buttonWidth, DOT, holdIn, isApart, previewWindow, seatAt, wayOf } from "./preview-window";
import { PreviewSheet } from "./PreviewSheet";
import { readReveal, subscribeReveal } from "./reveal-progress";

export { DOT, GLIDE };

/** The phone's way into edit mode (Dec 15, 2026): hold the parked dot for `ms` and the ring fills, then sign-in opens. */
export const HOLD = { ms: 1500, drain: 250, slop: 10, to: "/edit" } as const;

/**
 * The scroll dot. It sits parked under the rule on load. With a fine pointer it takes over the cursor and trails it,
 * with a ring for the story's progress, then shrinks to a small dot once the story is done. Over an index row it
 * stretches into "Click to open", and after a pause the study's preview unrolls from behind it (Bernardo, Dec 22, 2026). With the keyboard, or with
 * reduced motion, button and window sit at the right of the row instead, with nothing travelling. It steps aside for the regular pointer over every other link and button, in the header and the footer alike. On touch, or with reduced motion, it stays parked and fades on the first scroll. Decoration only:
 * the page reads the same without it.
 *
 * On touch the parked dot also takes a finger: a tap rides the whole page down at GLIDE.pace, and a hold of HOLD.ms opens sign-in, the
 * phone's stand-in for the edit shortcut. Nothing shows it is there until its own pink ring starts to fill.
 */
export function ScrollDot({ previews = [] }: { previews?: IndexPreview[] }) {
  const dot = useRef<HTMLDivElement>(null);
  const sheet = useRef<HTMLDivElement>(null);
  const router = useRouter();

  useEffect(() => {
    const el = dot.current!;
    const root = document.documentElement;
    const fine = matchMedia("(hover: hover) and (pointer: fine)");
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    const preview = previewWindow(sheet.current!, previews, () => {
      paint();
      if (following && !last) frame = requestAnimationFrame(step);
    });
    const mouse = { x: 0, y: 0 },
      target = { x: 0, y: 0 },
      at = { x: 0, y: 0 };
    let following = false,
      pinned: Element | null = null,
      frame = 0,
      last = 0;

    // The hold: 0 to 1 while a finger rests on the parked dot, back to 0 once it lifts.
    const hit = el.querySelector<HTMLElement>(".home-dot-hit")!;
    let held = 0,
      pressed: { id: number; x: number; y: number } | null = null,
      holdFrame = 0,
      holdLast = 0;
    const holdStep = (now: number) => {
      const dt = holdLast ? now - holdLast : 16;
      holdLast = now;
      held = Math.min(1, Math.max(0, held + (pressed ? dt / HOLD.ms : -dt / HOLD.drain)));
      // Reduced motion: the ring fills in thirds instead of sweeping.
      const shown = reduced.matches ? Math.floor(held * 3) / 3 : held;
      el.style.setProperty("--held", String(shown));
      // On until the drain is done, so the ring outlasts the finger. The story's ring (data-ring) is another one.
      if (held > 0) el.dataset.held = "on";
      else delete el.dataset.held;
      if (pressed && held >= 1) {
        pressed = null;
        router.push(HOLD.to);
        return;
      }
      if (pressed || held > 0) holdFrame = requestAnimationFrame(holdStep);
      else {
        holdLast = 0;
        paint();
      }
    };
    const onDown = (event: PointerEvent) => {
      if (following || event.pointerType === "mouse" || scrollY > 60) return;
      pressed = { id: event.pointerId, x: event.clientX, y: event.clientY };
      el.dataset.hold = "on";
      cancelAnimationFrame(holdFrame);
      holdLast = 0;
      holdFrame = requestAnimationFrame(holdStep);
    };
    const release = (event: PointerEvent, tap: boolean) => {
      if (!pressed || pressed.id !== event.pointerId) return;
      const quick = held < 0.2;
      pressed = null;
      delete el.dataset.hold;
      // A short touch is the tap a visitor means: down the page. With reduced motion nothing rides: one screen, at once.
      if (!tap || !quick) return;
      if (reduced.matches) scrollBy({ top: innerHeight * 0.9, behavior: "instant" });
      else glide();
    };
    const onUp = (event: PointerEvent) => release(event, true);
    const onCancel = (event: PointerEvent) => release(event, false);
    const onDrift = (event: PointerEvent) => {
      if (pressed && Math.hypot(event.clientX - pressed.x, event.clientY - pressed.y) > HOLD.slop)
        release(event, false);
    };
    const noMenu = (event: Event) => event.preventDefault();

    const draw = () => {
      const move = `translate(${at.x}px, ${at.y}px)`;
      el.style.transform = move;
      sheet.current!.style.transform = move;
      preview.move(at.x);
    };

    // What the pointer is over. Asked again on every scroll and reveal step, since the page moves under a still
    // pointer and no pointer event says so.
    const sense = (under: Element | null) => {
      const row = under?.closest?.(".index-row") ?? null;
      el.dataset.over = row
        ? "row"
        : under?.closest?.(".home :is(a, button)")
          ? "control"
          : "";
      // A locked study's row: the button says so, and is as wide as its words.
      if (row) el.dataset.way = wayOf(row);
      target.x = row ? holdIn(mouse.x, root.clientWidth, buttonWidth(row)) : mouse.x;
      preview.over(row);
      target.y = preview.hold(mouse.y);
      root.classList.toggle("dot-apart", isApart(target.y, mouse.y));
    };

    // The keyboard and reduced motion have no trailing dot, so the button and its window sit at the row's right end,
    // clear of the titles, and stay with the row as the page scrolls.
    const seat = (row: Element) => {
      Object.assign(at, seatAt(row));
      at.y = preview.hold(at.y);
      draw();
    };
    const pin = (row: Element) => {
      if (row === pinned) return;
      pinned = row;
      cancelAnimationFrame(frame);
      last = 0;
      el.hidden = false;
      el.style.opacity = "1";
      el.dataset.follow = "on";
      el.dataset.over = "row";
      el.dataset.way = wayOf(row);
      seat(row);
      preview.over(row, true);
      seat(row);
    };
    const unpin = () => {
      if (!pinned) return;
      pinned = null;
      preview.over(null);
      el.dataset.over = "";
      if (!following) {
        delete el.dataset.follow;
        el.style.transform = "";
      }
      paint();
      if (following && !last) frame = requestAnimationFrame(step);
    };

    const paint = () => {
      if (pinned) seat(pinned);
      else if (following) sense(document.elementFromPoint(mouse.x, mouse.y));
      const progress = readReveal();
      const top = scrollY < 4;
      el.dataset.label = top ? "scroll" : "";
      el.style.setProperty("--progress", String(progress));
      el.dataset.ring = following && !top && progress < 1 ? "on" : "";
      el.dataset.done = following && progress >= 1 ? "on" : "";
      if (!following && !pinned) el.style.opacity = String(Math.max(0, 1 - scrollY / 120));
    };

    const step = (now: number) => {
      const dt = Math.min(0.05, last ? (now - last) / 1000 : 0.016);
      last = now;
      const k = 1 - Math.exp(-dt / DOT.lag);
      at.x += (target.x - at.x) * k;
      at.y += (target.y - at.y) * k;
      draw();
      if (Math.hypot(target.x - at.x, target.y - at.y) > 0.3)
        frame = requestAnimationFrame(step);
      else last = 0;
    };

    const onMove = (event: PointerEvent) => {
      if (event.pointerType !== "mouse" || !fine.matches) return;
      if (reduced.matches) {
        const row = (event.target as Element).closest?.(".index-row");
        if (row) pin(row);
        else unpin();
        return;
      }
      mouse.x = event.clientX;
      mouse.y = event.clientY;
      if (!following) {
        following = true;
        Object.assign(at, mouse);
        el.dataset.follow = "on";
        el.style.opacity = "1";
        root.classList.add("dot-cursor");
      }
      unpin();
      sense(event.target as Element);
      el.hidden = false;
      paint();
      if (!last) frame = requestAnimationFrame(step);
    };
    const onLeave = () => {
      if (reduced.matches) unpin();
      if (!following || pinned) return;
      el.hidden = true;
      preview.over(null);
    };
    const onFocus = (event: FocusEvent) => {
      const row = (event.target as Element).closest?.(".index-row:focus-visible");
      if (row && fine.matches && !root.hasAttribute(KEYS_IDLE)) pin(row);
    };
    // A row that wipes in under a still pointer only counts once its wipe has finished, after the last scroll event.
    const onSettle = (event: TransitionEvent) =>
      (event.target as Element).closest?.(".home-rest") && paint();

    addEventListener("pointermove", onMove, { passive: true });
    addEventListener("focusin", onFocus);
    addEventListener("focusout", unpin);
    root.addEventListener("pointerleave", onLeave);
    addEventListener("scroll", paint, { passive: true });
    addEventListener("transitionend", onSettle);
    hit.addEventListener("pointerdown", onDown);
    hit.addEventListener("pointerup", onUp);
    hit.addEventListener("pointercancel", onCancel);
    hit.addEventListener("pointerleave", onCancel);
    hit.addEventListener("pointermove", onDrift);
    hit.addEventListener("contextmenu", noMenu);
    const unsubscribe = subscribeReveal(paint);
    paint();
    return () => {
      cancelAnimationFrame(frame);
      cancelAnimationFrame(holdFrame);
      stopGlide();
      preview.stop();
      delete el.dataset.follow;
      delete el.dataset.hold;
      delete el.dataset.held;
      el.dataset.over = "";
      el.style.transform = "";
      hit.removeEventListener("pointerdown", onDown);
      hit.removeEventListener("pointerup", onUp);
      hit.removeEventListener("pointercancel", onCancel);
      hit.removeEventListener("pointerleave", onCancel);
      hit.removeEventListener("pointermove", onDrift);
      hit.removeEventListener("contextmenu", noMenu);
      removeEventListener("pointermove", onMove);
      removeEventListener("focusin", onFocus);
      removeEventListener("focusout", unpin);
      root.removeEventListener("pointerleave", onLeave);
      removeEventListener("scroll", paint);
      removeEventListener("transitionend", onSettle);
      root.classList.remove("dot-cursor", "dot-apart");
      unsubscribe();
    };
  }, [router, previews]);

  return (
    <div className="home-dot-anchor" aria-hidden="true">
      <PreviewSheet ref={sheet} />
      <div ref={dot} className="home-dot">
        <svg
          viewBox="0 0 16 16"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="square"
        >
          <path d="M8 2.5v10M3.8 8.6 8 12.8l4.2-4.2" />
        </svg>
        <span className="home-dot-hit" />
        <span className="home-dot-open">Click to open</span>
        <span className="home-dot-open" data-way="password">
          Click to enter password
        </span>
        <span className="home-dot-label">Scroll</span>
      </div>
    </div>
  );
}
