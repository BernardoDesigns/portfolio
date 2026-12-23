"use client";

import { useSyncExternalStore } from "react";
import { readTheme, setTheme, subscribeTheme, type Theme } from "./theme";

export function useTheme(): Theme {
  return useSyncExternalStore(subscribeTheme, readTheme, () => "light");
}

// One filled moon in every theme (Bernardo, Dec 15, 2026): its fill and the track's outline take the theme's text
// color, and where it sits says on or off. Its end comes from CSS reading the theme (.moon in the token stylesheet),
// so nothing here moves it on load.
//
// The moon is drawn from two exact circles so its gap to the pill is the same everywhere: a disc of radius 6.5
// centered on the pill's left round end (9.5, 9.5), with a bite of radius 6.55 centered at (15.1, 5.9). The path runs
// 0.4 inside both and a 0.8 round-joined stroke brings the edge back out and rounds the two tips. The outline is 1.5,
// the icons' line, and grows outward (Bernardo, Dec 23, 2026): the pill is 35 by 20, half a unit past the 34 by 19 its
// parts are drawn on. So its inner edge keeps a radius of 8.5, and the ring between moon and pill is 2 all the way around.
export function ThemeSwitch() {
  const theme = useTheme();
  return (
    <button
      type="button"
      role="switch"
      aria-checked={theme === "dark"}
      aria-label="Dark theme"
      className="theme-switch"
      onClick={() => setTheme(theme === "dark" ? "light" : "dark", document.documentElement)}
    >
      <svg width="35" height="20" viewBox="-0.5 -0.5 35 20" fill="none" aria-hidden="true">
        <rect x="0.25" y="0.25" width="33.5" height="18.5" rx="9.25" strokeWidth="1.5" className="theme-track" />
        <path
          className="moon"
          fill="currentColor"
          stroke="currentColor"
          strokeWidth="0.8"
          strokeLinejoin="round"
          d="M8.589 3.468A6.1 6.1 0 1 0 14.609 12.833A6.95 6.95 0 0 1 8.589 3.468Z"
        />
      </svg>
    </button>
  );
}
