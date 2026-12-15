"use client";

import { useSyncExternalStore } from "react";
import { readTheme, setTheme, subscribeTheme, type Theme } from "./theme";

export function useTheme(): Theme {
  return useSyncExternalStore(subscribeTheme, readTheme, () => "light");
}

// One filled moon in every theme (Bernardo, Dec 15, 2026): its fill and the track's outline take the theme's text
// color, and where it sits says on or off. Its end comes from CSS reading the theme (.moon in the token stylesheet),
// so nothing here moves it on load. The path is ported from priority-map-demo.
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
      <svg width="34" height="19" viewBox="0 0 34 19" fill="none" aria-hidden="true">
        <rect x="0.5" y="0.5" width="33" height="18" rx="9" className="theme-track" />
        <path
          className="moon"
          fill="currentColor"
          d="M8.49013 3C8.46086 3.00005 8.43165 3.00266 8.40283 3.0078C6.81071 3.29059 5.37954 4.15251 4.38498 5.42753C3.39042 6.70254 2.90282 8.30048 3.0161 9.91355C3.12938 11.5266 3.83552 13.0407 4.99852 14.1642C6.16152 15.2877 7.69911 15.9412 9.31513 15.9986C9.39718 16.0016 9.47923 15.9986 9.56058 15.9986C10.61 15.9992 11.6441 15.7471 12.5755 15.2636C13.5069 14.7801 14.3082 14.0794 14.9116 13.2208C14.9605 13.1469 14.9891 13.0613 14.9944 12.9728C14.9997 12.8842 14.9816 12.7958 14.9419 12.7165C14.9022 12.6372 14.8423 12.5698 14.7682 12.521C14.6941 12.4722 14.6085 12.4438 14.5199 12.4387C13.521 12.351 12.5556 12.0349 11.6984 11.5146C10.8412 10.9944 10.1151 10.284 9.57617 9.43837C9.03728 8.59274 8.70006 7.63452 8.59057 6.63777C8.48108 5.64102 8.60226 4.63245 8.94473 3.69C8.97387 3.6146 8.98457 3.53332 8.97594 3.45295C8.96731 3.37257 8.93961 3.29542 8.89514 3.22792C8.85066 3.16042 8.79071 3.10452 8.72026 3.06487C8.64981 3.02523 8.57091 3.00299 8.49013 3Z"
        />
      </svg>
    </button>
  );
}
