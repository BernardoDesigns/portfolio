/**
 * The dock's swipe (Bernardo, Dec 23, 2026). While the dock is open a finger pulls it down and the page behind holds still.
 * It closes when let go past `share` of its height, or `far` px if that is less, or when flicked down at `flick` px a
 * millisecond. Anything less and it goes back up. The first `slop` px move nothing, so a tap stays a tap.
 */
export const SWIPE = { slop: 6, share: 0.25, far: 96, flick: 0.4, window: 80 } as const;

/** Whether a pull of `pulled` px, let go at `speed` px a millisecond (down is positive), closes a dock `height` px tall. */
export function letsGo(pulled: number, speed: number, height: number) {
  if (pulled <= 0) return false;
  // Moving back up at the end is a change of mind, however far it had come.
  if (speed < -SWIPE.flick / 2) return false;
  return pulled > Math.min(SWIPE.far, height * SWIPE.share) || speed > SWIPE.flick;
}

/** Hold the page still and let `el` be pulled down until the returned function is called. `close` is asked for once. */
export function swipeDock(el: HTMLElement, close: () => void) {
  let finger: { id: number; from: number; pulled: number; native: boolean | null } | null = null;
  let trail: { y: number; at: number }[] = [];

  const inside = (event: Event) => el.contains(event.target as Node);
  const scrolls = () => el.scrollHeight > el.clientHeight + 1;
  const touch = (event: TouchEvent) => [...event.touches].find(({ identifier }) => identifier === finger?.id);
  const rest = () => {
    finger = null;
    delete el.dataset.held;
    el.style.transform = "";
  };

  const onStart = (event: TouchEvent) => {
    // A second finger is a pinch: the dock goes back up and the browser zooms.
    if (event.touches.length > 1) return rest();
    if (!inside(event)) return;
    const { identifier: id, clientY } = event.touches[0];
    finger = { id, from: clientY, pulled: 0, native: scrolls() ? null : false };
    trail = [{ y: clientY, at: event.timeStamp }];
  };

  const onMove = (event: TouchEvent) => {
    if (event.touches.length > 1) return;
    const point = touch(event);
    if (finger && point) {
      const moved = point.clientY - finger.from;
      // A dock too tall for the window scrolls its own words, and only a pull down from their top moves the dock. The
      // first move decides, since the browser won't hand a scroll back once it has begun.
      finger.native ??= moved <= 0 || el.scrollTop > 0;
      if (finger.native) return;
      trail = [...trail.filter(({ at }) => event.timeStamp - at < SWIPE.window), { y: point.clientY, at: event.timeStamp }];
      if (finger.pulled || moved > SWIPE.slop) {
        finger.pulled = Math.max(0, moved - SWIPE.slop);
        el.dataset.held = "";
        el.style.transform = `translateY(${finger.pulled}px)`;
      }
    }
    if (event.cancelable) event.preventDefault();
  };

  const onEnd = (event: TouchEvent) => {
    if (!finger || touch(event)) return;
    const { pulled } = finger;
    const first = trail[0],
      last = trail[trail.length - 1];
    // A finger that stopped before it lifted has no speed left.
    const speed = event.timeStamp - last.at < SWIPE.window ? (last.y - first.y) / Math.max(1, last.at - first.at) : 0;
    if (event.type === "touchcancel" || !letsGo(pulled, speed, el.offsetHeight)) return rest();
    // On down from where the finger left it. The inline place goes once the dock is shut, in the stop below.
    finger = null;
    delete el.dataset.held;
    el.dataset.swiped = "";
    el.style.transform = "translateY(100%)";
    close();
  };

  const onWheel = (event: WheelEvent) => {
    // With ctrl it is a trackpad's pinch.
    if (!event.ctrlKey && !(inside(event) && scrolls())) event.preventDefault();
  };

  const live = { passive: false };
  delete el.dataset.swiped;
  document.addEventListener("touchstart", onStart, { passive: true });
  document.addEventListener("touchmove", onMove, live);
  document.addEventListener("touchend", onEnd);
  document.addEventListener("touchcancel", onEnd);
  document.addEventListener("wheel", onWheel, live);
  return () => {
    document.removeEventListener("touchstart", onStart);
    document.removeEventListener("touchmove", onMove);
    document.removeEventListener("touchend", onEnd);
    document.removeEventListener("touchcancel", onEnd);
    document.removeEventListener("wheel", onWheel);
    rest();
  };
}
