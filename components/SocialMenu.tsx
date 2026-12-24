"use client";

import Link from "next/link";
import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { siteConfig, type SocialEntry } from "../app/(site)/site-config";
import { ArrowGlyph } from "./icons";

/** The panel is as wide as the window: the twelve columns and the two gutters beside them, one board each. */
const BOARDS = 14;
/** How far the page may move under the open panel before it closes, in px. */
const SCROLL = 24;
/** A tapped link's fill is seen through before the panel goes: one pour up, then a beat. */
const SEEN = 600;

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

  // Going back brings the same page out of hiding, so the panel is put away as the page goes.
  useLayoutEffect(
    () => () => {
      setPour(undefined);
      setHeld(undefined);
    },
    [],
  );

  useEffect(() => {
    if (!open) return;
    const from = scrollY;
    const shut = () => setPour("shut");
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

  // A link was opened: its row stays filled for a moment, then the panel goes.
  const [opened, setOpened] = useState(false);
  useEffect(() => {
    if (!opened) return;
    const timer = setTimeout(() => {
      setPour("shut");
      setHeld(undefined);
      setOpened(false);
    }, SEEN);
    return () => clearTimeout(timer);
  }, [opened]);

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
        onClick={() => setPour(open ? "shut" : "open")}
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
              // A finger cannot hover, so its press fills the row. A press that ends anywhere but in a click lets go of it.
              onPointerDown: (event: React.PointerEvent) => event.pointerType !== "mouse" && setHeld(network),
              onPointerLeave: () => setHeld(undefined),
              onClick: () => {
                setHeld(network);
                setOpened(true);
              },
            };
            const inside = (
              <>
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
