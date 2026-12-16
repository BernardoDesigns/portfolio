"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { readReveal, subscribeReveal } from "./reveal-progress";

/** Bernardo's picked dot (Dec 13, 2026): 48px, 50ms lag, "Scroll" label, progress ring, small once the story ends. */
export const DOT = { size: 48, small: 14, lag: 0.05 } as const;

/** The phone's way into edit mode (Dec 15, 2026): hold the parked dot for `ms` and the ring fills, then sign-in opens. */
export const HOLD = { ms: 1500, drain: 250, slop: 10, to: "/edit" } as const;

/**
 * The tap's ride down the page (Dec 16, 2026): the whole page at a casual pace, `pace` screens a second, easing in over
 * `ease` ms. Any touch, wheel or key hands the page back.
 */
export const GLIDE = { pace: 0.4, ease: 600 } as const;

const GLIDE_ENDS = ["touchstart", "pointerdown", "wheel", "keydown"] as const;

/**
 * The scroll dot. It sits parked under the rule on load. With a fine pointer it takes over the cursor and trails it,
 * with a ring for the story's progress, then shrinks to a small dot once the story is done, and reads "Open" over an
 * index row, and steps aside for the regular pointer over the header's social links and theme switch. On touch, or with reduced motion, it stays parked and fades on the first scroll. Decoration only:
 * the page reads the same without it.
 *
 * On touch the parked dot also takes a finger: a tap rides the whole page down at GLIDE.pace, and a hold of HOLD.ms opens sign-in, the
 * phone's stand-in for the edit shortcut. Nothing shows it is there until the ring starts to fill.
 */
export function ScrollDot() {
  const dot = useRef<HTMLDivElement>(null);
  const router = useRouter();

  useEffect(() => {
    const el = dot.current!;
    const root = document.documentElement;
    const fine = matchMedia("(hover: hover) and (pointer: fine)");
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    const target = { x: 0, y: 0 },
      at = { x: 0, y: 0 };
    let following = false,
      frame = 0,
      last = 0;

    // What the pointer is over. Asked again on every scroll and reveal step, since the page moves under a still
    // pointer and no pointer event says so.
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
      el.style.setProperty("--progress", String(shown));
      el.dataset.ring = held > 0 ? "on" : "";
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
    // The glide: one frame loop that walks the page to its end. It keeps its own position, since a phone rounds
    // scrollY and a slow pace would stall on the rounding.
    let glideFrame = 0,
      glideLast = 0,
      glideFrom = 0,
      glideAt = 0;
    const stopGlide = () => {
      cancelAnimationFrame(glideFrame);
      glideFrame = 0;
      for (const type of GLIDE_ENDS) removeEventListener(type, stopGlide);
    };
    const glideStep = (now: number) => {
      const dt = Math.min(50, now - glideLast);
      glideLast = now;
      // The page grows as the story arms and the index wipes in, so its end is asked for on every frame.
      const end = root.scrollHeight - innerHeight;
      const speed = GLIDE.pace * innerHeight * Math.min(1, (now - glideFrom) / GLIDE.ease);
      glideAt = Math.min(end, glideAt + (speed * dt) / 1000);
      scrollTo({ top: glideAt, behavior: "instant" });
      if (glideAt >= end) stopGlide();
      else glideFrame = requestAnimationFrame(glideStep);
    };
    const glide = () => {
      stopGlide();
      glideAt = scrollY;
      glideFrom = glideLast = performance.now();
      for (const type of GLIDE_ENDS) addEventListener(type, stopGlide, { passive: true });
      glideFrame = requestAnimationFrame(glideStep);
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

    const sense = (under: Element | null) => {
      el.dataset.over = under?.closest?.(".index-row")
        ? "row"
        : under?.closest?.(".home-top :is(a, button)")
          ? "control"
          : "";
    };

    const paint = () => {
      if (following) sense(document.elementFromPoint(target.x, target.y));
      const progress = readReveal();
      const top = scrollY < 4;
      el.dataset.label = top ? "scroll" : "";
      // While a finger holds the dot, the ring is the hold's, not the story's.
      if (held === 0 && !pressed) {
        el.style.setProperty("--progress", String(progress));
        el.dataset.ring = following && !top && progress < 1 ? "on" : "";
      }
      el.dataset.done = following && progress >= 1 ? "on" : "";
      if (!following) el.style.opacity = String(Math.max(0, 1 - scrollY / 120));
    };

    const step = (now: number) => {
      const dt = Math.min(0.05, last ? (now - last) / 1000 : 0.016);
      last = now;
      const k = 1 - Math.exp(-dt / DOT.lag);
      at.x += (target.x - at.x) * k;
      at.y += (target.y - at.y) * k;
      el.style.transform = `translate(${at.x}px, ${at.y}px)`;
      if (Math.hypot(target.x - at.x, target.y - at.y) > 0.3)
        frame = requestAnimationFrame(step);
      else last = 0;
    };

    const onMove = (event: PointerEvent) => {
      if (event.pointerType !== "mouse" || !fine.matches || reduced.matches)
        return;
      target.x = event.clientX;
      target.y = event.clientY;
      if (!following) {
        following = true;
        Object.assign(at, target);
        el.dataset.follow = "on";
        el.style.opacity = "1";
        root.classList.add("dot-cursor");
      }
      sense(event.target as Element);
      el.hidden = false;
      paint();
      if (!last) frame = requestAnimationFrame(step);
    };
    const onLeave = () => following && (el.hidden = true);
    // A row that wipes in under a still pointer only counts once its wipe has finished, after the last scroll event.
    const onSettle = (event: TransitionEvent) =>
      (event.target as Element).closest?.(".home-rest") && paint();

    addEventListener("pointermove", onMove, { passive: true });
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
      hit.removeEventListener("pointerdown", onDown);
      hit.removeEventListener("pointerup", onUp);
      hit.removeEventListener("pointercancel", onCancel);
      hit.removeEventListener("pointerleave", onCancel);
      hit.removeEventListener("pointermove", onDrift);
      hit.removeEventListener("contextmenu", noMenu);
      removeEventListener("pointermove", onMove);
      root.removeEventListener("pointerleave", onLeave);
      removeEventListener("scroll", paint);
      removeEventListener("transitionend", onSettle);
      root.classList.remove("dot-cursor");
      unsubscribe();
    };
  }, [router]);

  return (
    <div className="home-dot-anchor" aria-hidden="true">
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
        <span className="home-dot-open">Open</span>
        <span className="home-dot-label">Scroll</span>
      </div>
    </div>
  );
}
