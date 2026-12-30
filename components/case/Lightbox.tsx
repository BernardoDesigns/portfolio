"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { DOT } from "../home/preview-window";
import { ArrowGlyph, CrossGlyph } from "../icons";
import { drawn, FIT, fitted, held, MAX, nextStep, pillWidth, pillWords, reachOf, realSlides, seat, stepBy, stepOf, STEPS, stepsFor, stepWords, transformOf, wheelMove, zoomed, type Size, type View } from "./lightbox";

/** The figures whose images open: an image block and a slide show, in a case study's own text. */
const FIGURES = "main.case-study figure.block-image, main.case-study figure.slide-show";
/** One pour, in milliseconds (--duration-pour): how long the image takes to grow and to go back. */
const POUR = 320;
/** A finger's second tap counts as a double tap inside this long, and a press that travels this far is a drag. */
const DOUBLE = 320;
const SLOP = 6;
/** How far a finger travels sideways, at fit, to turn a slide show. */
const SWIPE = 50;

/**
 * The lightbox (Bernardo, Dec 28, 2026: "a magnifying glass when you are over the images and it opens a light box
 * that lets you see it larger and has zoom controls"; his pick of the sketch, "Grows in place" with the "Click to
 * enlarge" pill). No new surface: the page's own ground comes up over the text and the image grows from where it
 * sits to the size of the window. Three steps, 1×, 2× and 4×; a finger's double tap walks through them (a mouse's click does not), a drag moves a
 * zoomed image as do two fingers on a trackpad and the wheel, a pinch zooms on the spot, and a slide show keeps its arrows.
 *
 * It is mounted once by the case study's layout and listens on the page, so the blocks stay server components. A
 * figure that opens carries one button, the magnifier (components/blocks/ZoomOpen.tsx): the server leaves it out in the
 * editor, on a linked image and on an empty slot, and the stylesheet hides it until this is mounted (:root[data-zoom]).
 * Nothing is added to a block from here: the study's own segment may hydrate after this layout's effect has run.
 */
export function Lightbox() {
  const pathname = usePathname();
  const dialog = useRef<HTMLDialogElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const big = useRef<HTMLImageElement>(null);
  const caption = useRef<HTMLParagraphElement>(null);
  const turn = useRef<HTMLDivElement>(null);
  const count = useRef<HTMLSpanElement>(null);
  const steps = useRef<HTMLDivElement>(null);
  const pillOut = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = document.documentElement;
    const box = dialog.current!;
    const room = stage.current!;
    const image = big.current!;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    const fine = matchMedia("(hover: hover) and (pointer: fine)");

    type Open = { figure: Element; opener: HTMLElement | null; set: HTMLImageElement[]; index: number; captions: string[] };
    let open: Open | null = null;
    let closing = false;
    /** When it opened: the second click of a double click that opened it comes right after, and is not a press of its own. */
    let opened = 0;
    let view: View = FIT;
    let size: Size = { width: 0, height: 0 };
    // How far the image on show zooms, and its steps (./lightbox's reachOf): the file's own pixels set both.
    let reach: number = MAX;
    let ladder: number[] = [...STEPS];
    let dragging = false;
    let wait: ReturnType<typeof setTimeout> | undefined;

    /* ---- Finding the images ---- */
    const figureOf = (el: Element | null) => {
      const figure = el?.closest(FIGURES) ?? null;
      // The server gives the magnifier only to a figure that opens: a linked image and an empty slot have none.
      return figure?.querySelector(":scope > .zoom-open") ? figure : null;
    };
    const imageUnder = (el: Element | null) => {
      const img = el instanceof HTMLImageElement ? el : null;
      if (!img) return null;
      const figure = figureOf(img);
      if (!figure) return null;
      return figure.matches(".slide-show") && !img.closest(".slide") ? null : img;
    };
    const slidesOf = (figure: Element) => {
      const cells = [...(figure.querySelector(".slide-view")?.children ?? [])];
      const total = Number(/of (\d+)/.exec(cells[0]?.getAttribute("aria-label") ?? "")?.[1]) || cells.length;
      // The loop's two copies say so themselves where the slide show marks them; where it doesn't, they are the two ends.
      return cells.some((cell) => cell.hasAttribute("data-copy")) ? cells.filter((cell) => !cell.hasAttribute("data-copy")) : realSlides(cells, total);
    };
    // The stylesheet shows the magnifiers, and the zoom pointer, only while this is here to answer them.
    root.setAttribute("data-zoom", "");

    /* ---- Drawing ---- */
    const stageBox = () => room.getBoundingClientRect();
    const draw = (to: View, glide = false) => {
      view = to;
      room.toggleAttribute("data-glide", glide && !reduced.matches);
      image.style.transform = transformOf(view, size);
      room.toggleAttribute("data-in", view.scale > 1 + 1e-3);
      const on = stepOf(view.scale, ladder);
      let slot = "";
      for (const button of steps.current!.querySelectorAll("button")) {
        const pressed = !button.hidden && Number(button.dataset.scale ?? button.dataset.step) === on;
        button.setAttribute("aria-pressed", String(pressed));
        if (pressed) slot = button.dataset.step ?? "";
      }
      // The fill follows the group's mark: the stylesheet keeps borders and fills off [aria-pressed] (the editor's rule).
      // The mark names the button's place (1, 2, 4), not its scale: the last one's scale is the image's own.
      steps.current!.dataset.on = slot;
      words();
    };
    const fit = () => {
      const current = open?.set[open.index];
      if (!current) return;
      const natural = { width: Number(current.getAttribute("width")) || current.naturalWidth, height: Number(current.getAttribute("height")) || current.naturalHeight };
      const at = stageBox();
      size = fitted(natural, at);
      image.style.width = `${size.width}px`;
      image.style.height = `${size.height}px`;
      // How far this file zooms before it has no more pixels to show, and the steps on the way there.
      reach = reachOf(natural, size);
      ladder = stepsFor(reach);
      const scales = [1, ladder.length === 3 ? ladder[1] : null, ladder.length > 1 ? reach : null];
      [...steps.current!.querySelectorAll("button")].forEach((button, place) => {
        const scale = scales[place];
        button.hidden = scale === null;
        if (scale === null) return;
        button.dataset.scale = String(scale);
        if (place) button.textContent = stepWords(scale);
      });
      steps.current!.hidden = ladder.length < 2;
      room.toggleAttribute("data-flat", ladder.length < 2);
    };
    /** The small image as it is drawn on the page now, in the window. */
    const seatOf = (small: HTMLImageElement) => {
      const rect = small.getBoundingClientRect();
      if (!rect.width || !rect.height || !size.width) return null;
      const natural = { width: Number(small.getAttribute("width")) || small.naturalWidth, height: Number(small.getAttribute("height")) || small.naturalHeight };
      return seat(drawn(rect, natural, getComputedStyle(small).objectFit), size, stageBox());
    };
    /** Shows slide `index`: the file the page already has at once, then the full one when it has arrived. */
    const load = (index: number) => {
      if (!open) return;
      const total = open.set.length;
      open.index = ((index % total) + total) % total;
      const small = open.set[open.index];
      const full = small.getAttribute("src") ?? "";
      const have = small.currentSrc || full;
      image.src = have;
      image.alt = small.alt;
      caption.current!.textContent = open.captions[open.index] ?? "";
      turn.current!.hidden = total < 2;
      // The count reads as the page's does: "Image 2 of 5" to a screen reader, "2 / 5" to the eye.
      const said = (words: string) => Object.assign(document.createElement("span"), { className: "sr-only", textContent: words });
      const bar = Object.assign(document.createElement("span"), { textContent: "/" });
      bar.setAttribute("aria-hidden", "true");
      count.current!.replaceChildren(said("Image "), `${open.index + 1} `, bar, said("of"), ` ${total}`);
      fit();
      draw(FIT);
      // An animation shown still (reduced motion) stays the still. Anything else trades up to its whole file: a slide's
      // animation that waited for its turn on the page starts here, when it is the one on show.
      const still = reduced.matches && !!small.closest("picture")?.querySelector('source[media*="reduced-motion"], source[data-waits]');
      if (still || !full || new URL(full, location.href).href === have) return;
      const whole = new Image();
      const mine = open;
      const place = open.index;
      whole.src = full;
      whole.decode().then(
        () => {
          if (open === mine && open.index === place) image.src = full;
        },
        () => {},
      );
    };

    /* ---- Opening and closing ---- */
    const show = (figure: Element, small: HTMLImageElement, opener: HTMLElement | null) => {
      if (open || closing) return;
      const slides = figure.matches(".slide-show");
      const cells = slides ? slidesOf(figure) : [];
      const set = slides ? cells.map((cell) => cell.querySelector("img")).filter((img): img is HTMLImageElement => !!img) : [small];
      const here = slides ? Math.max(0, cells.findIndex((cell) => cell.getAttribute("aria-label") === small.closest(".slide")?.getAttribute("aria-label"))) : 0;
      const captions = slides ? [...figure.querySelectorAll(".slide-captions p")].map((p) => p.textContent ?? "") : [figure.querySelector("figcaption")?.textContent ?? ""];
      open = { figure, opener, set, index: here, captions };
      opened = performance.now();
      leavePill();
      // Where the page has a scrollbar that takes room, its room is kept, so nothing shifts as the page is held still.
      if (window.innerWidth > root.clientWidth) root.style.scrollbarGutter = "stable";
      root.setAttribute("data-lightbox", "");
      box.setAttribute("aria-label", slides ? "Slide show, larger" : "Image, larger");
      box.showModal();
      load(here);
      const from = reduced.matches ? null : seatOf(small);
      if (from) {
        room.setAttribute("data-growing", "");
        room.removeAttribute("data-glide");
        image.style.transform = transformOf(from, size);
        // The browser takes the starting place in before it is told the end.
        image.getBoundingClientRect();
        draw(FIT, true);
        clearTimeout(wait);
        wait = setTimeout(() => room.removeAttribute("data-growing"), POUR);
      }
      box.setAttribute("data-state", "open");
      box.querySelector<HTMLElement>(".lightbox-close")?.focus({ preventScroll: true });
    };
    const done = () => {
      const was = open;
      clearTimeout(wait);
      if (box.open) box.close();
      box.removeAttribute("data-state");
      room.removeAttribute("data-growing");
      room.removeAttribute("data-glide");
      root.removeAttribute("data-lightbox");
      root.style.scrollbarGutter = "";
      image.removeAttribute("src");
      open = null;
      closing = false;
      leavePill();
      // The keyboard goes back to the button it came from. A mouse or a finger pressed the image, which holds no focus:
      // the dialog hands focus back to where it was, never to a button the mouse cannot see.
      was?.opener?.focus({ preventScroll: true });
    };
    const hide = () => {
      if (!open || closing) return;
      closing = true;
      leavePill();
      // A slide show is left on the image the visitor ended on.
      const scroller = open.figure.querySelector<HTMLElement>(".slide-view");
      if (scroller && open.set.length > 1) {
        const cell = open.set[open.index].closest(".slide");
        const at = cell ? [...scroller.children].indexOf(cell) : -1;
        if (at >= 0) scroller.scrollTo({ left: at * scroller.clientWidth, behavior: "instant" });
      }
      const to = reduced.matches ? null : seatOf(open.set[open.index]);
      // With nothing to glide, it still stays for a moment: the click of the tap that closed it lands on it, not on the page under it.
      if (!to) {
        clearTimeout(wait);
        wait = setTimeout(done, 80);
        return;
      }
      room.setAttribute("data-growing", "");
      room.setAttribute("data-glide", "");
      image.style.transform = transformOf(to, size);
      box.setAttribute("data-state", "closing");
      clearTimeout(wait);
      wait = setTimeout(done, POUR);
    };

    /* ---- The page: a click on an image, or on its magnifier ---- */
    const onClick = (event: MouseEvent) => {
      if (open || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const target = event.target as Element;
      const button = target.closest?.<HTMLElement>(".zoom-open");
      if (button) {
        const figure = figureOf(button);
        const small = figure?.matches(".slide-show") ? figure.querySelector<HTMLImageElement>(".slide:not([aria-hidden]) img") ?? figure.querySelector<HTMLImageElement>(".slide img") : figure?.querySelector("img");
        if (figure && small) show(figure, small, button);
        return;
      }
      const small = imageUnder(target);
      if (small) show(figureOf(small)!, small, null);
    };

    /* ---- The open image: steps, keys, wheel, drag, pinch ---- */
    const centerOf = (event: { clientX: number; clientY: number }) => {
      const at = stageBox();
      return { x: event.clientX - (at.left + at.width / 2), y: event.clientY - (at.top + at.height / 2) };
    };
    const to = (scale: number, at?: { x: number; y: number }, glide = true) => draw(zoomed(view, scale, size, stageBox(), at, reach), glide);
    const onStep = (event: MouseEvent) => {
      const pressed = (event.target as Element).closest?.<HTMLElement>("[data-step]");
      const step = Number(pressed?.dataset.scale ?? pressed?.dataset.step);
      if (step && open && !closing) to(step);
    };
    const onTurn = (event: MouseEvent) => {
      const way = (event.target as Element).closest?.("button");
      if (way && open && !closing) load(open.index + (way.matches(".slide-prev") ? -1 : 1));
    };
    const onKey = (event: KeyboardEvent) => {
      if (!open || closing || event.metaKey || event.ctrlKey || event.altKey) return;
      const { key } = event;
      if (key === "+" || key === "=") to(stepBy(view.scale, 1, ladder));
      else if (key === "-" || key === "_") to(stepBy(view.scale, -1, ladder));
      else if (key === "0") to(1);
      else if (key.startsWith("Arrow")) {
        if (view.scale > 1 + 1e-3) {
          const by = 80;
          const x = key === "ArrowLeft" ? by : key === "ArrowRight" ? -by : 0;
          const y = key === "ArrowUp" ? by : key === "ArrowDown" ? -by : 0;
          draw(held({ ...view, x: view.x + x, y: view.y + y }, size, stageBox(), reach), true);
        } else if (open.set.length > 1 && (key === "ArrowLeft" || key === "ArrowRight")) load(open.index + (key === "ArrowLeft" ? -1 : 1));
        else return;
      } else return;
      event.preventDefault();
    };
    const onWheel = (event: WheelEvent) => {
      if (!open || closing) return;
      event.preventDefault();
      const move = wheelMove(event, stageBox().height);
      // A trackpad's pinch, or the wheel with Ctrl or Command: zoom on the spot under the pointer.
      if ("zoom" in move) return to(view.scale * move.zoom, centerOf(event), false);
      // Two fingers swiping, or the wheel: the image goes with them, as far as its edge. At fit there is nowhere to go.
      if (view.scale > 1 + 1e-3) draw(held({ ...view, x: view.x + move.x, y: view.y + move.y }, size, stageBox(), reach));
    };
    // Safari on a Mac sends a trackpad's pinch as gesture events of its own, never as a wheel. (On an iPhone the
    // fingers are followed as pointers below, and these are left alone.)
    let pinched: number | null = null;
    const onGesture = (event: Event) => {
      event.preventDefault();
      const gesture = event as Event & { scale?: number; clientX?: number; clientY?: number };
      // A pinch counts from its own start. One that began while something else had the image is let go whole.
      if (event.type === "gesturestart") pinched = open && !closing && !fingers.size ? view.scale : null;
      if (event.type === "gestureend" || !open || closing || fingers.size) return void (pinched = null);
      if (pinched === null || typeof gesture.scale !== "number") return;
      to(pinched * gesture.scale, typeof gesture.clientX === "number" ? centerOf(gesture as { clientX: number; clientY: number }) : undefined, false);
    };

    const fingers = new Map<number, { x: number; y: number }>();
    let travelled = 0;
    let sideways = 0;
    let pinch: { apart: number; scale: number } | null = null;
    let tapped = 0;
    const onImage = (event: { clientX: number; clientY: number }) => {
      const rect = image.getBoundingClientRect();
      return event.clientX >= rect.left && event.clientX <= rect.right && event.clientY >= rect.top && event.clientY <= rect.bottom;
    };
    const onDown = (event: PointerEvent) => {
      if (!open || closing || (event.pointerType === "mouse" && event.button !== 0)) return;
      room.setPointerCapture(event.pointerId);
      fingers.set(event.pointerId, { x: event.clientX, y: event.clientY });
      if (fingers.size === 1) travelled = sideways = 0;
      if (fingers.size === 2) {
        const [a, b] = [...fingers.values()];
        pinch = { apart: Math.hypot(a.x - b.x, a.y - b.y) || 1, scale: view.scale };
      }
    };
    const onDrag = (event: PointerEvent) => {
      const was = fingers.get(event.pointerId);
      if (!was) return;
      const dx = event.clientX - was.x;
      const dy = event.clientY - was.y;
      fingers.set(event.pointerId, { x: event.clientX, y: event.clientY });
      if (fingers.size === 2 && pinch) {
        const [a, b] = [...fingers.values()];
        to((pinch.scale * Math.hypot(a.x - b.x, a.y - b.y)) / pinch.apart, centerOf({ clientX: (a.x + b.x) / 2, clientY: (a.y + b.y) / 2 }), false);
        travelled = Infinity;
        return;
      }
      travelled += Math.abs(dx) + Math.abs(dy);
      if (view.scale > 1 + 1e-3) {
        if (travelled > SLOP && !dragging) {
          dragging = true;
          room.setAttribute("data-dragging", "");
          leavePill();
        }
        draw(held({ ...view, x: view.x + dx, y: view.y + dy }, size, stageBox(), reach));
      } else sideways += dx;
    };
    const onUp = (event: PointerEvent) => {
      if (!fingers.delete(event.pointerId)) return;
      if (fingers.size) return;
      const dragged = dragging;
      dragging = false;
      room.removeAttribute("data-dragging");
      if (pinch) {
        pinch = null;
        return;
      }
      if (!open || closing || dragged) return;
      if (view.scale <= 1 + 1e-3 && open.set.length > 1 && Math.abs(sideways) > SWIPE) return load(open.index + (sideways < 0 ? 1 : -1));
      if (travelled > SLOP) return;
      // The second click of a double click that opened it neither zooms nor closes, with or without a glide.
      if (event.pointerType === "mouse" && performance.now() - opened < DOUBLE) return;
      // A press beside the image, on the bare ground, is the way back.
      if (!onImage(event)) return hide();
      // Bernardo, Dec 29, 2026: "click to zoom should only be on mobile surfaces". A mouse's click on the image does
      // nothing: it zooms with the row of steps, the keys, a pinch, or Ctrl or Command with the wheel, and drags to move.
      if (event.pointerType === "mouse") return;
      const now = performance.now();
      if (now - tapped < DOUBLE) {
        tapped = 0;
        to(nextStep(view.scale, ladder), centerOf(event));
      } else tapped = now;
    };
    const onCancel = (event: PointerEvent) => {
      fingers.delete(event.pointerId);
      pinch = null;
      dragging = false;
      room.removeAttribute("data-dragging");
    };
    const onEscape = (event: Event) => {
      event.preventDefault();
      hide();
    };
    const onResize = () => {
      if (!open || closing) return;
      fit();
      draw(held(view, size, stageBox(), reach));
    };

    /* ---- The pill: the mouse's stand-in over an image ---- */
    const mouse = { x: 0, y: 0 };
    const at = { x: 0, y: 0 };
    let pill: HTMLElement | null = null;
    let frame = 0;
    let last = 0;
    let pointed = false;
    const words = () => {
      // The pill is the page's: while an image is open it is away, and keeps its words and width for its return.
      const el = pillOut.current;
      if (!el || open) return;
      const say = pillWords(!!open);
      if (el.textContent !== say) el.textContent = say;
      const width = pillWidth(say);
      el.style.width = `${width}px`;
      el.style.marginLeft = `${-width / 2}px`;
    };
    function leavePill() {
      cancelAnimationFrame(frame);
      last = 0;
      pill?.removeAttribute("data-shown");
      pill = null;
      root.classList.remove("zoom-cursor");
    }
    const step = (now: number) => {
      if (!pill) return;
      const dt = Math.min(0.05, last ? (now - last) / 1000 : 0.016);
      last = now;
      const k = reduced.matches ? 1 : 1 - Math.exp(-dt / DOT.lag);
      at.x += (mouse.x - at.x) * k;
      at.y += (mouse.y - at.y) * k;
      pill.style.translate = `${at.x}px ${at.y}px`;
      if (Math.hypot(mouse.x - at.x, mouse.y - at.y) > 0.3) frame = requestAnimationFrame(step);
      else last = 0;
    };
    const sense = (under: Element | null) => {
      // Over the open image a click does nothing (zoom by click is a finger's double tap), so nothing is promised.
      const over = closing || dragging || open ? false : !!imageUnder(under);
      if (!over) return leavePill();
      const next = pillOut.current!;
      if (pill !== next) {
        leavePill();
        pill = next;
        Object.assign(at, mouse);
        pill.style.translate = `${at.x}px ${at.y}px`;
        words();
        pill.setAttribute("data-shown", "");
        root.classList.add("zoom-cursor");
      }
      if (!last) frame = requestAnimationFrame(step);
    };
    const onMove = (event: PointerEvent) => {
      pointed = event.pointerType === "mouse" && fine.matches;
      if (!pointed) return leavePill();
      mouse.x = event.clientX;
      mouse.y = event.clientY;
      sense(event.target as Element);
    };
    const onLeave = () => {
      pointed = false;
      leavePill();
    };
    // The page moves under a still pointer, and no pointer event says so.
    const onScroll = () => {
      if (pointed && !open) sense(document.elementFromPoint(mouse.x, mouse.y));
    };

    const stepsEl = steps.current!;
    const turnEl = turn.current!;
    const closeEl = box.querySelector(".lightbox-close")!;
    document.addEventListener("click", onClick);
    addEventListener("pointermove", onMove, { passive: true });
    addEventListener("scroll", onScroll, { passive: true });
    addEventListener("resize", onResize);
    root.addEventListener("pointerleave", onLeave);
    box.addEventListener("cancel", onEscape);
    box.addEventListener("keydown", onKey);
    closeEl.addEventListener("click", hide);
    stepsEl.addEventListener("click", onStep);
    turnEl.addEventListener("click", onTurn);
    room.addEventListener("wheel", onWheel, { passive: false });
    for (const type of ["gesturestart", "gesturechange", "gestureend"]) room.addEventListener(type, onGesture);
    room.addEventListener("pointerdown", onDown);
    room.addEventListener("pointermove", onDrag);
    room.addEventListener("pointerup", onUp);
    room.addEventListener("pointercancel", onCancel);
    return () => {
      if (open) done();
      clearTimeout(wait);
      leavePill();
      root.removeAttribute("data-zoom");
      document.removeEventListener("click", onClick);
      removeEventListener("pointermove", onMove);
      removeEventListener("scroll", onScroll);
      removeEventListener("resize", onResize);
      root.removeEventListener("pointerleave", onLeave);
      box.removeEventListener("cancel", onEscape);
      box.removeEventListener("keydown", onKey);
      closeEl.removeEventListener("click", hide);
      stepsEl.removeEventListener("click", onStep);
      turnEl.removeEventListener("click", onTurn);
      room.removeEventListener("wheel", onWheel);
      for (const type of ["gesturestart", "gesturechange", "gestureend"]) room.removeEventListener(type, onGesture);
      room.removeEventListener("pointerdown", onDown);
      room.removeEventListener("pointermove", onDrag);
      room.removeEventListener("pointerup", onUp);
      room.removeEventListener("pointercancel", onCancel);
    };
    // A new study is a new page of images under the same layout.
  }, [pathname]);

  return (
    <>
      <dialog ref={dialog} className="lightbox" aria-label="Image, larger">
        <div className="lightbox-ground" aria-hidden="true">
          <div className="grain" />
          <div className="seams" />
        </div>
        <div ref={stage} className="lightbox-stage">
          {/* eslint-disable-next-line @next/next/no-img-element -- the file the page already drew, then its whole one: no loader */}
          <img ref={big} alt="" draggable={false} />
        </div>
        <div className="lightbox-head">
          <p ref={caption} className="lightbox-caption" />
          <button type="button" className="icon-link lightbox-close" aria-label="Close">
            <CrossGlyph />
          </button>
        </div>
        <div className="lightbox-foot">
          <div ref={turn} className="slide-nav lightbox-turn" hidden>
            <button type="button" className="icon-link slide-prev" aria-label="Previous image">
              <ArrowGlyph />
            </button>
            <span ref={count} className="slide-count" aria-live="polite" aria-atomic="true" />
            <button type="button" className="icon-link slide-next" aria-label="Next image">
              <ArrowGlyph />
            </button>
          </div>
          <div ref={steps} className="lightbox-steps" data-on="1" role="group" aria-label="Zoom">
            {STEPS.map((step) => (
              <button key={step} type="button" data-step={step} aria-pressed={step === 1} aria-label={step === 1 ? "1×, fit" : undefined}>
                {step}×
              </button>
            ))}
          </div>
        </div>
      </dialog>
      <div ref={pillOut} className="zoom-pill" aria-hidden="true" />
    </>
  );
}
