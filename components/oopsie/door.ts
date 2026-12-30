/**
 * The way into the editor from the Under Construction page (Bernardo, Dec 24, 2026). While the whole site is locked the
 * page has no dot to hold, so its print is the key: a finger that rests on it and keeps still fills home's pink ring
 * around itself, and then sign-in opens. A finger that moves is rubbing the print, and lets go of the hold. Nothing on
 * the page says the door is there.
 *
 * Home's own numbers (HOLD in ScrollDot), kept here so the page does not ship the dot: `ms` to fill, `drain` to empty,
 * `slop` of drift before the hold lets go. `wait` is the door's own: the ring starts that long after the finger lands,
 * so a rub never flashes pink.
 */
export const DOOR = { ms: 1500, drain: 250, slop: 10, wait: 250, to: "/edit" } as const;

type Press = { id: number; x: number; y: number; since: number };

/**
 * The hold on `print`, drawn by `ring` (--held from 0 to 1, data-held while there is any). `open` is called once, full.
 * `counts` says whether a press may start a hold at all: left out, every finger on the print does.
 */
export function createDoor(print: HTMLElement, ring: HTMLElement, open: () => void, counts?: (event: PointerEvent) => boolean) {
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  let pressed: Press | null = null,
    held = 0,
    frame = 0,
    last = 0;
  const step = (now: number) => {
    const dt = last ? now - last : 16;
    last = now;
    const filling = pressed && now - pressed.since >= DOOR.wait;
    held = Math.min(1, Math.max(0, held + (filling ? dt / DOOR.ms : pressed ? 0 : -dt / DOOR.drain)));
    // Reduced motion: the ring fills in thirds instead of sweeping, as home's does.
    ring.style.setProperty("--held", String(reduced.matches ? Math.floor(held * 3) / 3 : held));
    // On until the drain is done, so the ring outlasts the finger.
    if (held > 0) ring.dataset.held = "on";
    else delete ring.dataset.held;
    if (pressed && held >= 1) {
      pressed = null;
      open();
      return;
    }
    if (pressed || held > 0) frame = requestAnimationFrame(step);
    else last = 0;
  };
  const release = (event?: PointerEvent) => {
    if (pressed && (!event || event.pointerId === pressed.id)) pressed = null;
  };
  const onDown = (event: PointerEvent) => {
    // A mouse keeps the keyboard shortcut, as on home. A second finger is a pinch, not a hold.
    if (event.pointerType === "mouse" || !event.isPrimary) return release();
    if (counts && !counts(event)) return release();
    const box = print.getBoundingClientRect();
    ring.style.setProperty("translate", `${event.clientX - box.left}px ${event.clientY - box.top}px`);
    pressed = { id: event.pointerId, x: event.clientX, y: event.clientY, since: performance.now() };
    cancelAnimationFrame(frame);
    last = 0;
    frame = requestAnimationFrame(step);
  };
  const onDrift = (event: PointerEvent) => {
    if (pressed && pressed.id === event.pointerId && Math.hypot(event.clientX - pressed.x, event.clientY - pressed.y) > DOOR.slop) release(event);
  };
  // A long press must not bring up the browser's own menu in place of the ring.
  const noMenu = (event: Event) => event.preventDefault();
  print.addEventListener("pointerdown", onDown);
  print.addEventListener("pointermove", onDrift);
  print.addEventListener("pointerup", release);
  print.addEventListener("pointercancel", release);
  print.addEventListener("pointerleave", release);
  print.addEventListener("contextmenu", noMenu);
  return () => {
    cancelAnimationFrame(frame);
    print.removeEventListener("pointerdown", onDown);
    print.removeEventListener("pointermove", onDrift);
    print.removeEventListener("pointerup", release);
    print.removeEventListener("pointercancel", release);
    print.removeEventListener("pointerleave", release);
    print.removeEventListener("contextmenu", noMenu);
    delete ring.dataset.held;
  };
}
