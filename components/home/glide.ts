/**
 * The ride down the home page (Dec 16, 2026): a casual pace, `pace` screens a second, easing in over `ease` ms. Any
 * touch, wheel or key hands the page back. The scroll dot's tap rides to the page's end, and Work in the header rides
 * to the index at the very same pace (Bernardo, Dec 17, 2026).
 */
export const GLIDE = { pace: 0.4, ease: 600 } as const;

const ENDS = ["touchstart", "pointerdown", "wheel", "keydown"] as const;

// One ride at a time, whoever starts it. It keeps its own position, since a phone rounds scrollY and a slow pace
// would stall on the rounding.
let frame = 0,
  last = 0,
  from = 0,
  at = 0,
  endOf: () => number = () => 0;

export function stopGlide() {
  cancelAnimationFrame(frame);
  frame = 0;
  for (const type of ENDS) removeEventListener(type, stopGlide);
}

function step(now: number) {
  const dt = Math.min(50, now - last);
  last = now;
  // The page grows as the story arms and the index wipes in, so the end is asked for on every frame.
  const end = Math.min(endOf(), document.documentElement.scrollHeight - innerHeight);
  const speed = GLIDE.pace * innerHeight * Math.min(1, (now - from) / GLIDE.ease);
  at = Math.min(end, at + (speed * dt) / 1000);
  scrollTo({ top: at, behavior: "instant" });
  if (at >= end) stopGlide();
  else frame = requestAnimationFrame(step);
}

/** Ride down to `end` (a scroll position, asked for on every frame). With none: the end of the page. */
export function glide(end: () => number = () => Infinity) {
  stopGlide();
  endOf = end;
  at = scrollY;
  from = last = performance.now();
  // Added after the press that started the ride (a click comes after its own pointerdown and keydown).
  for (const type of ENDS) addEventListener(type, stopGlide, { passive: true });
  frame = requestAnimationFrame(step);
}
