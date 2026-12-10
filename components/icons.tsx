import type { ReactNode } from "react";

// Hand-drawn glyphs on a 24px grid: 1.5px stroke, no fill, colored by currentColor,
// hidden from screen readers.
const glyph = (paths: ReactNode) =>
  function Glyph() {
    return (
      <svg
        width="24"
        height="24"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        {paths}
      </svg>
    );
  };

export const LinkedInGlyph = glyph(
  <>
    <rect x="3.5" y="3.5" width="17" height="17" rx="2" />
    <path d="M8 10.5V16M8 7.75v.01M12 16v-5.5M12 13c0-1.5 1-2.5 2.5-2.5S17 11.5 17 13v3" />
  </>,
);

export const GitHubGlyph = glyph(
  <path d="M12 5.5C10.5 5.5 9.400 5.700 8.200 6.300C7 5.500 6 5.500 5.600 5.600C5.100 6.600 5.100 7.600 5.400 8.500C4.700 9.300 4.300 10.300 4.300 11.500C4.300 15.500 6.900 16.500 9.500 16.800C9 17.300 8.800 17.900 8.800 18.800V21M12 5.500C13.500 5.500 14.600 5.700 15.800 6.300C17 5.500 18 5.500 18.400 5.600C18.900 6.600 18.900 7.600 18.600 8.500C19.300 9.300 19.700 10.300 19.700 11.500C19.700 15.500 17.100 16.500 14.500 16.800C15 17.300 15.200 17.900 15.200 18.800V21M9.500 19.300C7 20.100 6.300 18.500 5.500 17.800" />,
);

export const XGlyph = glyph(
  <>
    <path d="M4 4h4l12 16h-4Z" />
    <path d="M4.500 20l6.800-7.300M19.500 4l-6.800 7.300" />
  </>,
);

export const EmailGlyph = glyph(
  <>
    <rect x="3" y="5" width="18" height="14" rx="2" />
    <path d="M3.500 7l8.500 6 8.500-6" />
  </>,
);
