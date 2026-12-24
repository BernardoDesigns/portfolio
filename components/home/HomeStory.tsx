"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { writeReveal } from "./reveal-progress";
import { STORY_TOLD } from "./story-told";

/** Bernardo's picked feel (Dec 13, 2026, home reveal sketch): Rise, 2.2 screens, 35% overlap, pour, 230ms lag. */
export const STORY = {
  screens: 2.2,
  overlap: 0.35,
  lag: 0.23,
  fit: 0.86,
  /** The fingerprint mark sits centered, then slides to the right, clear of the lines, over this share of the scrub. */
  mark: 0.22,
} as const;

const pour = bezier(0.7, 0, 0.2, 1);
const clamp = (x: number) => Math.min(1, Math.max(0, x));

/**
 * The sticky header and the scrub story. The name, the sentence and the four lines stay pinned while the page
 * scrolls STORY.screens screens; the lines rise out of the floor one after another, then the whole header lets go.
 * Without script, with reduced motion, or `still` (home in edit mode), the lines simply sit there and nothing pins.
 */
export function HomeStory({
  header,
  lines,
  words,
  still = false,
}: {
  header: ReactNode;
  lines: string[];
  /** Edit mode: the lines as fields, in place of the plain ones. They are list items, and they speak for themselves. */
  words?: ReactNode;
  still?: boolean;
}) {
  const track = useRef<HTMLDivElement>(null);
  const pin = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const stage = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (still) return;
    const trackEl = track.current!,
      pinEl = pin.current!,
      listEl = list.current!,
      stageEl = stage.current!;
    const items = [...listEl.querySelectorAll<HTMLElement>("li > span")];
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    const shown = items.map(() => 0);
    let frame = 0,
      last = 0,
      scrub = 1,
      mark = 0,
      snap = false;

    const layout = () => {
      listEl.style.removeProperty("--words-size");
      if (reduced.matches) {
        trackEl.style.removeProperty("height");
        trackEl.removeAttribute("data-armed");
        stageEl.style.removeProperty("--mark");
        // The lines stand at the stylesheet's size, which stops shrinking at 56px. On a narrow phone the widest one can be
        // wider than the frame, so shrink them all until it fits.
        const room = pinEl.clientWidth;
        const widest = Math.max(...items.map((item) => item.getBoundingClientRect().width));
        if (widest > room)
          listEl.style.setProperty("--words-size", `${Math.floor((parseFloat(getComputedStyle(listEl).fontSize) * room) / widest)}px`);
        return;
      }
      // Size the words so the widest line fills STORY.fit of the frame, then shrink them if the pinned header
      // would be taller than the window.
      const frameWidth = pinEl.clientWidth;
      const widest = Math.max(...items.map((item) => item.scrollWidth)) || 1;
      let size =
        (parseFloat(getComputedStyle(listEl).fontSize) *
          STORY.fit *
          frameWidth) /
        widest;
      listEl.style.setProperty("--words-size", `${size}px`);
      const over = pinEl.offsetHeight - innerHeight;
      if (over > 0) {
        size *= Math.max(0.3, 1 - over / listEl.offsetHeight);
        listEl.style.setProperty("--words-size", `${size}px`);
      }
      // Phones size the mark to the window and center it there: it needs to know how far down the pin its stage starts.
      stageEl.style.setProperty("--stage-top", `${stageEl.offsetTop}px`);
      scrub = STORY.screens * innerHeight;
      trackEl.style.height = `${pinEl.offsetHeight + scrub}px`;
      trackEl.dataset.armed = "";
      // The story ends as the strip under it meets the pin. On an upright tablet the rest of the page can be too short to
      // scroll that far, which left a hole under the lines: it is at least as tall as the window's room under the pin.
      trackEl.parentElement?.style.setProperty("--pin-height", `${pinEl.offsetHeight}px`);
      // The index's echo of the mark (phones): the same track and pin, measured from the index, so both stick as one.
      const indexEl = trackEl.parentElement?.querySelector<HTMLElement>(".home-index");
      const markEl = stageEl.querySelector<HTMLElement>(".home-mark");
      if (indexEl && markEl) {
        const set = (name: string, px: number) => indexEl.style.setProperty(name, `${px}px`);
        set("--echo-track-top", trackEl.getBoundingClientRect().top - indexEl.getBoundingClientRect().top);
        set("--echo-track-height", trackEl.offsetHeight);
        set("--echo-pin-height", pinEl.offsetHeight);
        set("--echo-top", stageEl.offsetTop + markEl.offsetTop);
        set("--echo-height", markEl.offsetHeight);
      }
      tick(performance.now());
    };

    const tick = (now: number) => {
      cancelAnimationFrame(frame);
      const dt = Math.min(0.05, last ? (now - last) / 1000 : 0.016);
      last = now;
      const progress = reduced.matches
        ? 1
        : clamp(-trackEl.getBoundingClientRect().top / scrub);
      writeReveal(progress);
      const n = items.length,
        o = STORY.overlap,
        span = 1 / (n - (n - 1) * o);
      // A snap lands on the targets at once, with no lag to play out.
      const k = snap ? 1 : 1 - Math.exp(-dt / STORY.lag);
      let moving = false;
      const markTarget = clamp(progress / STORY.mark);
      mark += (markTarget - mark) * k;
      if (Math.abs(markTarget - mark) < 0.0005) mark = markTarget;
      else moving = true;
      stageEl.style.setProperty("--mark", pour(mark).toFixed(4));
      items.forEach((item, i) => {
        const target = clamp((progress - i * span * (1 - o)) / span);
        shown[i] += (target - shown[i]) * k;
        if (Math.abs(target - shown[i]) < 0.0005) shown[i] = target;
        else moving = true;
        item.style.transform = reduced.matches
          ? ""
          : `translateY(${(1 - pour(shown[i])) * 108}%)`;
      });
      if (moving) frame = requestAnimationFrame(tick);
      else last = 0;
    };

    const onScroll = () => {
      if (!last) tick(performance.now());
    };
    // Lay out now, before the wipe below measures what is under the fold; the observer keeps it right afterwards.
    layout();
    // A link to a place on this page (Work, from a case study's bar) was scrolled to before the track above took its
    // height, so the place has moved: go to it again.
    if (location.hash === `#${STORY_TOLD}`) {
      // Back from a case study by the name in its bar: open on the story's last frame, already told, and tidy the
      // address. With reduced motion nothing pins and the lines already stand, so the top of the page is that frame.
      if (!reduced.matches) {
        snap = true;
        scrollTo({ top: trackEl.getBoundingClientRect().top + scrollY + scrub, behavior: "instant" });
        tick(performance.now());
        snap = false;
      }
      history.replaceState(history.state, "", location.pathname + location.search);
    } else if (location.hash.length > 1) document.getElementById(location.hash.slice(1))?.scrollIntoView();
    const observer = new ResizeObserver(layout);
    observer.observe(document.documentElement);
    addEventListener("scroll", onScroll, { passive: true });
    reduced.addEventListener("change", layout);
    document.fonts?.ready.then(layout);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      removeEventListener("scroll", onScroll);
      reduced.removeEventListener("change", layout);
    };
  }, [still]);

  return (
    <div ref={track} className="home-track">
      <div ref={pin} className="home-pin">
        {header}
        {words ? null : <p className="sr-only">{lines.join(". ")}.</p>}
        <div ref={stage} className="home-stage">
          <div className="home-mark" aria-hidden="true" />
          <ul ref={list} className="home-words" aria-hidden={words ? undefined : "true"}>
            {words ??
              lines.map((line, at) => (
                <li key={`${at}-${line}`}>
                  <span>{line}</span>
                </li>
              ))}
          </ul>
        </div>
      </div>
    </div>
  );
}

/** A CSS cubic-bezier as a function of x, by Newton steps. */
function bezier(x1: number, y1: number, x2: number, y2: number) {
  const at = (a: number, b: number, t: number) =>
    3 * (1 - t) * (1 - t) * t * a + 3 * (1 - t) * t * t * b + t * t * t;
  return (x: number) => {
    let t = x;
    for (let i = 0; i < 6; i++) {
      const slope =
        3 * (1 - t) * (1 - t) * x1 +
        6 * (1 - t) * t * (x2 - x1) +
        3 * t * t * (1 - x2);
      if (Math.abs(slope) < 1e-5) break;
      t = clamp(t - (at(x1, x2, t) - x) / slope);
    }
    return at(y1, y2, t);
  };
}
