"use client";

import Link from "next/link";
import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { siteConfig, type SocialEntry } from "../app/(site)/site-config";
import { ArrowGlyph } from "./icons";
import { glyphs } from "./SocialRow";

/** The panel is as wide as the window: the twelve columns and the two gutters beside them, one board each. */
const BOARDS = 14;
/** How far the page may move under the open panel before it closes, in px. */
const SCROLL = 24;
/** How long the full row stands after its link has opened elsewhere (a new tab, the mail app) before the panel goes, in ms. */
const SEEN = 280;
/** The full row is on screen for this long before its link opens, in ms, so the last of the fill is seen. */
const FULL = 60;

/** How much of the row's fill is still to come, in ms: none under a pointer that was already there, or with reduced motion. */
const leftOf = (row: HTMLElement) =>
  Math.max(0, ...row.getAnimations({ subtree: true }).map((fill) => Number(fill.effect!.getComputedTiming().endTime) - Number(fill.currentTime ?? 0)));

const ORDER: SocialEntry["network"][] = ["linkedin", "github", "flickr", "x", "email"];

/**
 * The phone header's social links (Bernardo, Dec 24, 2026). A phone has no room for the icons beside his name, so a
 * plus stands in their place. A tap pours Ink boards down the page's own columns, and the links land on them as rows
 * that fill like the index's. The same plus, turned 45 degrees, closes it, as do Esc, a press on the page and a scroll.
 * It stands beside the icons in every header, and the stylesheet shows one or the other by the screen's width.
 */
export function SocialMenu({ entries = siteConfig.social }: { entries?: SocialEntry[] }) {
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const panel = useId();
  // Undefined until it is first opened, so nothing moves on load.
  const [pour, setPour] = useState<"open" | "shut">();
  const [held, setHeld] = useState<string>();
  const open = pour === "open";

  // A link waits for its row to fill before it opens (Bernardo, Dec 24, 2026): left halfway, the fill looks broken.
  const wait = useRef<ReturnType<typeof setTimeout>>(undefined);
  const through = useRef(false);

  // Closing takes back a link that has not opened yet.
  const shut = () => {
    clearTimeout(wait.current);
    wait.current = undefined;
    setPour("shut");
    setHeld(undefined);
  };

  const follow = (event: React.MouseEvent<HTMLAnchorElement>, network: string) => {
    // The row's own second click, below, and a click that asks for a new tab or window go straight through.
    if (through.current || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    if (wait.current) return;
    const row = event.currentTarget;
    flushSync(() => setHeld(network));
    const left = leftOf(row);
    // A plain timer, well under a second: a browser still counts the new tab as the tap's own, and does not block it.
    wait.current = setTimeout(() => {
      through.current = true;
      row.click();
      through.current = false;
      // A page of this site takes the panel with it as it arrives. Anything else leaves this page standing.
      const stays = row.target === "_blank" || row.origin !== location.origin || row.pathname === location.pathname;
      wait.current = stays ? setTimeout(shut, SEEN) : undefined;
    }, left && left + FULL);
  };

  // Going back brings the same page out of hiding, so the panel is put away as the page goes.
  useLayoutEffect(
    () => () => {
      clearTimeout(wait.current);
      wait.current = undefined;
      setPour(undefined);
      setHeld(undefined);
    },
    [],
  );

  useEffect(() => {
    if (!open) return;
    const from = scrollY;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      shut();
      button.current?.focus({ preventScroll: true });
    };
    // Work and the theme switch stay in use above the panel, so only a press outside the header closes it.
    const onDown = (event: PointerEvent) => !root.current!.parentElement!.contains(event.target as Node) && shut();
    const onScroll = () => Math.abs(scrollY - from) > SCROLL && shut();
    addEventListener("keydown", onKey);
    addEventListener("pointerdown", onDown);
    addEventListener("scroll", onScroll, { passive: true });
    return () => {
      removeEventListener("keydown", onKey);
      removeEventListener("pointerdown", onDown);
      removeEventListener("scroll", onScroll);
    };
  }, [open]);

  if (entries.length === 0) return null;
  const links = ORDER.flatMap((network) => entries.filter((entry) => entry.network === network));
  return (
    <div ref={root} className="social-menu" data-pour={pour}>
      <button
        ref={button}
        type="button"
        className="social-plus"
        aria-expanded={open}
        aria-controls={panel}
        aria-label="Social links"
        onClick={() => (open ? shut() : setPour("open"))}
      >
        {/* Its lines sit on 11.75, not 12, so their edges land on whole pixels as the theme switch's outline does: the
            two 1.5px lines are then drawn alike on every screen. */}
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true">
          <path d="M11.75 3.5v16.5M3.5 11.75h16.5" />
        </svg>
      </button>
      <div id={panel} className="social-boards" inert={!open}>
        {Array.from({ length: BOARDS }, (_, i) => (
          <i key={i} />
        ))}
        <ul>
          {links.map(({ network, label, href }) => {
            const row = {
              className: "social-way",
              href,
              "data-held": held === network ? "" : undefined,
              // A finger cannot hover, so its press fills the row. A press that slides off or becomes a scroll lets go.
              onPointerDown: (event: React.PointerEvent) => event.pointerType !== "mouse" && setHeld(network),
              onPointerCancel: () => setHeld(undefined),
              onPointerUp: (event: React.PointerEvent) =>
                !event.currentTarget.contains(document.elementFromPoint(event.clientX, event.clientY)) && setHeld(undefined),
              onClick: (event: React.MouseEvent<HTMLAnchorElement>) => follow(event, network),
            };
            const Glyph = glyphs[network];
            // The link's own icon leads its name (Bernardo, Dec 26, 2026): the same drawing the wide header shows.
            const inside = (
              <>
                <Glyph />
                <span>{label}</span>
                <ArrowGlyph />
              </>
            );
            return (
              <li key={network}>
                {href.startsWith("/") ? (
                  <Link {...row}>{inside}</Link>
                ) : (
                  <a {...row} {...(/^https?:/.test(href) ? { target: "_blank", rel: "noreferrer" } : {})}>
                    {inside}
                  </a>
                )}
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
