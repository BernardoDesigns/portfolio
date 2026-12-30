"use client";

import { Children, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { LESS_MOTION, shapeProps } from "./blocks/Picture";
import { ArrowGlyph } from "./icons";

const useLayout = typeof window === "undefined" ? useEffect : useLayoutEffect;

/**
 * The slide show's box and its controls (Bernardo, Dec 26, 2026). The slides sit side by side in a scroller the browser
 * snaps, so a finger swipes it with no script. A mouse gets two arrows centered under the image with the count between
 * them, a finger gets pips, and which one shows follows what last touched the block, never the screen's width. Both
 * loop: a copy of the last slide stands before the first and a copy of the first after the last, and once the scroll
 * rests on a copy it steps to the real one with no motion, so there is no rewind. The copies come after the first
 * paint, so the server's page is the plain row of slides. Under prefers-reduced-motion a step has no slide.
 *
 * An animation doesn't start until its slide is the one on show (Bernardo, Dec 28, 2026: "make every gif not start until
 * the user clicks next to view it"). Every slide's animation comes from the server waiting on its first frame
 * (./blocks/Picture `waits`). The slide on show is let go once the show has come into the window, so it starts at its
 * first frame as the visitor arrives; the slide left goes back to waiting, and starts over when it is shown again. Its
 * file is fetched when it is first shown, and nothing else holds it: a second holder (a file fetched ahead into an image)
 * would keep it running, and it would not start over. The copies never play. Less motion: first frames only.
 */
export function SlideShowBox({ shape, phoneShape, captions, editing = false, children }: { shape: number; phoneShape?: number; captions: ReactNode[]; editing?: boolean; children: ReactNode }) {
  const slides = Children.toArray(children);
  const count = slides.length;
  const turns = count > 1;
  const view = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState(0);
  const [copied, setCopied] = useState(false);
  // The copies are there once the page is up, while there is more than one slide to turn to.
  const looped = copied && turns;
  const [input, setInput] = useState<"mouse" | "touch">();
  // At rest only the slide on show is drawn (Bernardo, Dec 28, 2026: "removing the previous image entirely"): where the
  // box's width is not a whole number of pixels, the slide before it showed as a line at the box's edge. While the show
  // turns every slide is drawn, so one still slides out as the next slides in. Not before script is up: a finger can
  // swipe the server's page, and its slides all stay drawn.
  const [still, setStill] = useState(false);
  // The slide on show never passes the end: one may have been removed from under it in the editor.
  const here = Math.min(at, count - 1);
  // Where the scroller stands, in slides, copies counted.
  const lead = looped ? 1 : 0;

  const place = (cell: number, smooth = false) => {
    const el = view.current;
    if (!el) return;
    const still = el.ownerDocument.defaultView?.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollTo({ left: cell * el.clientWidth, behavior: smooth && !still ? "smooth" : "instant" });
  };
  const cellNow = () => {
    const el = view.current;
    return el && el.clientWidth ? Math.round(el.scrollLeft / el.clientWidth) : lead;
  };

  // After the first paint, a frame later: the server's page is the plain row, and the copies join it once it is up.
  useEffect(() => {
    if (!turns) return;
    const later = requestAnimationFrame(() => {
      setCopied(true);
      setStill(true);
    });
    return () => cancelAnimationFrame(later);
  }, [turns]);
  // The copies arrive, a slide is added or removed, or the box changes width: the slide on show stays on show.
  useLayout(() => {
    place(here + lead);
    const el = view.current;
    const Observer = el?.ownerDocument.defaultView?.ResizeObserver;
    if (!el || !Observer) return;
    const watch = new Observer(() => place(here + lead));
    watch.observe(el);
    return () => watch.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- placed again only when what is laid out changes
  }, [looped, count, here]);

  // Resting on a copy, the scroller steps to the slide it copies.
  const rest = useRef<ReturnType<typeof setTimeout>>(undefined);
  const settle = () => {
    const cell = cellNow();
    setStill(true);
    if (!looped) return setAt(Math.min(count - 1, Math.max(0, cell)));
    const slide = (cell - 1 + count) % count;
    if (cell === 0 || cell === count + 1) place(slide + 1);
    setAt(slide);
  };
  const onScroll = () => {
    // Away from where it rests: a turn has begun, and every slide is drawn again. Placing it where it already rests
    // (the copies arriving, the box resized) is no turn.
    const el = view.current;
    if (el && el.clientWidth && Math.abs(el.scrollLeft - (here + lead) * el.clientWidth) > 1) setStill(false);
    clearTimeout(rest.current);
    rest.current = setTimeout(settle, 90);
  };
  useEffect(() => () => clearTimeout(rest.current), []);

  // The show has reached the middle half of the window, once: from then on the slide on show plays.
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const el = view.current;
    const Observer = el?.ownerDocument.defaultView?.IntersectionObserver;
    if (!el || !Observer || seen) return;
    const see = (entries: IntersectionObserverEntry[]) => entries.some((entry) => entry.isIntersecting) && setSeen(true);
    // Or it is all in the window, for a short show at the foot of a page that can never be brought to the middle.
    const watches = [new Observer(see, { rootMargin: "-25% 0px" }), new Observer(see, { threshold: 0.9 })];
    for (const watch of watches) watch.observe(el);
    return () => watches.forEach((watch) => watch.disconnect());
  }, [seen]);
  // After every render (a slide may have been added or changed in the editor): the slide on show is let go, the rest wait.
  useEffect(() => {
    const el = view.current;
    if (!el) return;
    for (const cell of el.querySelectorAll<HTMLElement>(".slide")) {
      const plays = seen && cell.dataset.copy === undefined && Number(cell.dataset.slide) === here;
      for (const first of cell.querySelectorAll("source[data-waits]")) {
        if (plays) first.setAttribute("media", LESS_MOTION);
        else first.removeAttribute("media");
        first.toggleAttribute("data-let-go", plays);
      }
    }
    // In the editor an animation may have been swapped for a still: its source is no first frame now, and keeps no media of ours.
    for (const was of el.querySelectorAll("source[data-let-go]:not([data-waits])")) {
      was.removeAttribute("media");
      was.removeAttribute("data-let-go");
    }
  });

  const step = (by: number) => {
    if (!turns) return;
    setStill(false);
    let cell = cellNow();
    // Asked again while it rests on a copy: from the slide it copies.
    if (looped && cell === 0) place((cell = count));
    if (looped && cell === count + 1) place((cell = 1));
    const last = looped ? count + 1 : count - 1;
    place(Math.min(last, Math.max(0, cell + by)), true);
  };
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    // A caption being typed in the editor keeps its arrow keys.
    if (event.target !== event.currentTarget || (event.key !== "ArrowLeft" && event.key !== "ArrowRight")) return;
    event.preventDefault();
    step(event.key === "ArrowLeft" ? -1 : 1);
  };
  const touched = (event: PointerEvent<HTMLDivElement>) => setInput(event.pointerType === "mouse" ? "mouse" : "touch");

  const cells = looped ? [slides[count - 1], ...slides, slides[0]] : slides;
  // On the canvas too, so the editor on a phone draws what visitors see (Bernardo, Dec 30, 2026). The block's frame takes
  // its height points away while the phone's shape is drawn, so a drag never stores it as the one shape.
  const taller = !!phoneShape && phoneShape < shape - 0.001;
  const captioned = editing || captions.some((caption) => (typeof caption === "string" ? caption.trim() !== "" : caption != null && caption !== false));
  return (
    <div className="slide-box" data-input={input} onPointerDownCapture={touched}>
      <div
        ref={view}
        className="slide-view"
        role="group"
        aria-roledescription="slide show"
        aria-label={`Slide show, ${count} ${count === 1 ? "image" : "images"}`}
        tabIndex={turns ? 0 : undefined}
        data-resize-height=""
        data-still={still ? "" : undefined}
        onScroll={onScroll}
        onKeyDown={onKeyDown}
        {...shapeProps(shape)}
        // The box's shape under 700px, only when every image is taller than the box (lib/content/slides.ts).
        data-phone-shape={taller ? "" : undefined}
        style={taller ? ({ "--shape": shape, "--shape-phone": phoneShape } as CSSProperties) : shapeProps(shape).style}
      >
        {cells.map((slide, cell) => {
          const copy = looped && (cell === 0 || cell === count + 1);
          const index = looped ? (cell - 1 + count) % count : cell;
          return (
            <div key={copy ? `copy-${cell}` : `slide-${index}`} className="slide" data-slide={index} data-copy={copy ? "" : undefined} role="group" aria-roledescription="slide" aria-label={`${index + 1} of ${count}`} aria-hidden={copy || index !== here || undefined}>
              {slide}
            </div>
          );
        })}
      </div>
      {turns ? (
        <>
          <div className="slide-nav">
            <button type="button" className="icon-link slide-prev" aria-label="Previous image" onClick={() => step(-1)}>
              <ArrowGlyph />
            </button>
            <span className="slide-count" aria-live="polite" aria-atomic="true">
              <span className="sr-only">Image </span>
              {here + 1} <span aria-hidden="true">/</span>
              <span className="sr-only">of</span> {count}
            </span>
            <button type="button" className="icon-link slide-next" aria-label="Next image" onClick={() => step(1)}>
              <ArrowGlyph />
            </button>
          </div>
          <div className="slide-pips" aria-hidden="true">
            {slides.map((_, index) => (
              <span key={index} data-on={index === here ? "" : undefined} />
            ))}
          </div>
        </>
      ) : null}
      {captioned ? (
        <div className="slide-captions">
          {captions.map((caption, index) => (
            <p key={index} data-on={index === here ? "" : undefined} aria-hidden={index !== here || undefined}>
              {caption}
            </p>
          ))}
        </div>
      ) : null}
    </div>
  );
}
