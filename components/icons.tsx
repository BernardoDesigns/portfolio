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
  // Drawn on a smaller head, then scaled about its middle so it fills the grid like
  // the others. The stroke stays 1.5px.
  <path
    transform="translate(12 13) scale(1.15) translate(-12 -13)"
    vectorEffect="non-scaling-stroke"
    d="M12 5.5C10.5 5.5 9.4 5.7 8.2 6.3C7 5.5 6 5.5 5.6 5.6C5.1 6.6 5.1 7.6 5.4 8.5C4.7 9.3 4.3 10.3 4.3 11.5C4.3 15.5 6.9 16.5 9.5 16.8C9 17.3 8.8 17.9 8.8 18.8V21M12 5.5C13.5 5.5 14.6 5.7 15.8 6.3C17 5.5 18 5.5 18.4 5.6C18.9 6.6 18.9 7.6 18.6 8.5C19.3 9.3 19.7 10.3 19.7 11.5C19.7 15.5 17.1 16.5 14.5 16.8C15 17.3 15.2 17.9 15.2 18.8V21M9.5 19.3C7 20.1 6.3 18.5 5.5 17.8"
  />,
);

// Photography: a camera, a hump for the viewfinder and a ring for the lens (Bernardo, Dec 26, 2026, in place of Flickr's
// two rings: the photos are leaving Flickr). It and the envelope stand as tall as LinkedIn's square, 18.5 with the stroke
// (Bernardo, Dec 26, 2026: at 16 and 15.5 both "look a little smaller than all the others"), and 21.5 wide.
export const CameraGlyph = glyph(
  <>
    <path d="M2 8.5a2 2 0 0 1 2-2h3.25l2-3h5.5l2 3H20a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2Z" />
    <circle cx="12" cy="13.5" r="3.75" />
  </>,
);

export const XGlyph = glyph(
  <>
    <path d="M4 4h4l12 16h-4Z" />
    <path d="M4.5 20l6.8-7.3M19.5 4l-6.8 7.3" />
  </>,
);

export const PlayGlyph = glyph(<path d="M8 5.5v13l10.5-6.5Z" />);

/** Goes on to something: an arrow to the right, the end of an index row. */
export const ArrowGlyph = glyph(<path d="M4.5 12h15M13 5.5l6.5 6.5-6.5 6.5" />);

/** Leaves this page: an arrow up and to the right. */
export const OpenGlyph = glyph(<path d="M8 16 16.5 7.5M9.5 7.5h7v7" />);

export const PauseGlyph = glyph(<path d="M9 5.5v13M15 5.5v13" />);

// Two chevrons, one pointing left and one right, for the before and after grip.
export const GripGlyph = glyph(<path d="M9.5 8L5.5 12l4 4M14.5 8l4 4-4 4" />);

// A circle with an exclamation mark, for the sign-in error line.
export const ErrorGlyph = glyph(
  <>
    <circle cx="12" cy="12" r="9" />
    <path d="M12 7.5V13M12 16.5v.01" />
  </>,
);

// A solid warning triangle with its exclamation mark cut out, for a save or a publish that failed. The outline's stroke rounds
// the corners and narrows the two cuts to 1.5px, the family's line.
export const WarningGlyph = glyph(
  <path d="M12 4.5L20.75 19.5H3.25ZM10.5 9h3v5.25h-3ZM10.5 15.25h3v3h-3Z" fill="currentColor" fillRule="evenodd" />,
);

// The Command and Shift keys, drawn because the Latin-subset mono face has neither mark and two fallbacks looked uneven.
export const CommandGlyph = glyph(
  <path d="M15 9V6.5A2.5 2.5 0 1 1 17.5 9H15v6h2.5a2.5 2.5 0 1 1-2.5 2.5V15H9v2.5A2.5 2.5 0 1 1 6.5 15H9V9H6.5A2.5 2.5 0 1 1 9 6.5V9z" />,
);

export const ShiftGlyph = glyph(<path d="M12 4.5l7 7.5h-4v7.5H9V12H5z" />);

// Editor bar: the three preview widths, undo and redo, the two move arrows, the page menu's caret, and the italic mark.
export const PhoneGlyph = glyph(
  <>
    <rect x="7" y="3" width="10" height="18" rx="2" />
    <path d="M11 18h2" />
  </>,
);

export const TabletGlyph = glyph(
  <>
    <rect x="5" y="3" width="14" height="18" rx="2" />
    <path d="M11 18h2" />
  </>,
);

export const DesktopGlyph = glyph(
  <>
    <rect x="3" y="4.5" width="18" height="12" rx="2" />
    <path d="M9 20h6M12 16.5V20" />
  </>,
);

// The filled versions, shown on the selected preview. The body is solid and the phone's and tablet's home bar is cut out of it
// (an even-odd hole), so the cut shows whatever is behind the glyph and no second color is needed.
const HOME_BAR = "M11 17.25h2a.75.75 0 0 1 0 1.5h-2a.75.75 0 0 1 0-1.5z";
const solid = (d: string) => <path d={d + HOME_BAR} fill="currentColor" fillRule="evenodd" stroke="none" />;

export const PhoneFilledGlyph = glyph(solid("M9 3h6a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z"));

export const TabletFilledGlyph = glyph(solid("M7 3h10a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z"));

export const DesktopFilledGlyph = glyph(
  <>
    <rect x="3" y="4.5" width="18" height="12" rx="2" fill="currentColor" stroke="none" />
    <path d="M9 20h6M12 16.5V20" />
  </>,
);

export const UndoGlyph = glyph(<path d="M9 6L4.5 10.5 9 15M5 10.5h8.5a5 5 0 010 10H10" />);

export const RedoGlyph = glyph(<path d="M15 6l4.5 4.5L15 15M19 10.5h-8.5a5 5 0 000 10H14" />);

// A quarter turn clockwise: the image editor's.
export const TurnGlyph = glyph(<path d="M19 5v4.5h-4.5M18.5 9.5A7.5 7.5 0 1 0 19.5 14" />);

export const UpGlyph =glyph(<path d="M12 19V5M6 11l6-6 6 6" />);

export const DownGlyph = glyph(<path d="M12 5v14M6 13l6 6 6-6" />);

export const CheckGlyph = glyph(<path d="M5.5 12.5l4 4 9-9" />);

// Stop, in front of the word while a publish can still be stopped: a square, as on any player.
export const StopGlyph = glyph(<path d="M7 7h10v10H7z" />);

// A small cross: take this one away.
export const CrossGlyph = glyph(<path d="M7 7l10 10M17 7L7 17" />);

export const CaretGlyph =glyph(<path d="M7 10l5 5 5-5" />);

export const PlusGlyph = glyph(<path d="M12 5v14M5 12h14" />);

// Two columns of three dots, each a zero-length stroke the round caps swell into a dot.
export const HandleGlyph = glyph(<path d="M9 7h.01M15 7h.01M9 12h.01M15 12h.01M9 17h.01M15 17h.01" />);

// The index row's eye: open for a shown study, struck through for a hidden one.
export const EyeGlyph = glyph(
  <>
    <path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z" />
    <circle cx="12" cy="12" r="3" />
  </>,
);

export const EyeOffGlyph = glyph(
  <>
    <path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z" />
    <path d="M4 20L20 4" />
  </>,
);

// The index row's lock: shut on a locked study, its shackle swung open where a press unlocks it.
export const LockGlyph = glyph(<path d="M5.5 10.5h13v9h-13zM8.5 10.5V7.5a3.5 3.5 0 0 1 7 0v3" />);
export const LockOpenGlyph = glyph(<path d="M5.5 10.5h13v9h-13zM8.5 10.5V6.5a3.5 3.5 0 0 1 6.8-1.2" />);

// The Page menu's own marks (asked for by Bernardo, Dec 31, 2026; the drawings are the build's): a key for the password
// of hidden pages (his pick from four pairs sketched; the whole site's lock wears the padlock above, his word), a door
// to leave by, a clock, sliders and a list.
export const KeyGlyph = glyph(<path d="M11.5 15.5a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0zM10.5 13 19.5 4M16 7.5l2.5 2.5M13.5 10l2 2" />);
export const ExitGlyph = glyph(<path d="M14 4.5h5.5v15H14M4.5 12h10M11 8.5l3.5 3.5-3.5 3.5" />);
export const ClockGlyph = glyph(<path d="M20.5 12a8.5 8.5 0 1 1-17 0 8.5 8.5 0 0 1 17 0zM12 7.5V12l3 2" />);
export const SlidersGlyph = glyph(<path d="M4.5 7.5h6M14.5 7.5h5M4.5 16.5h3M11.5 16.5h8M10.5 5.5v4M7.5 14.5v4" />);
export const ListGlyph = glyph(<path d="M4.5 6.5h15M4.5 12h15M4.5 17.5h15" />);
// The index row's more button in edit mode: three dots, one over the other, drawn heavier so they read at a glance.
export const MoreGlyph = glyph(<path d="M12 6h.01M12 12h.01M12 18h.01" strokeWidth="2.5" />);

// The row menu's own: two sheets for Duplicate, an arrow coming down to a line for Unpublish, a bin for Delete.
export const CopyGlyph = glyph(<path d="M8.5 8.5h11v11h-11zM15.5 8.5v-4h-11v11h4" />);

// Two links of a chain: Copy link.
export const LinkGlyph = glyph(<path d="M10 13.5a4 4 0 0 0 5.7.4l3-3a4 4 0 0 0-5.7-5.7l-1.2 1.2M14 10.5a4 4 0 0 0-5.7-.4l-3 3a4 4 0 0 0 5.7 5.7l1.2-1.2" />);

export const TakeDownGlyph = glyph(<path d="M12 4.5v10M7.5 10.5l4.5 4.5 4.5-4.5M4.5 19.5h15" />);

export const TrashGlyph = glyph(<path d="M4.5 7h15M9.5 7V4.5h5V7M6.5 7l1 12.5h9L17.5 7M10 10.5v6M14 10.5v6" />);

// A slanted I with its two serifs, drawn as a glyph so no italic type is used. It stands 12 units tall,
// which at the bar's 20px drawing is the cap height of its letters (10px at 14px type).
export const ItalicGlyph = glyph(<path d="M9.5 6h6.5M8 18h6.5M13.5 6l-3 12" />);

// A U on its line, drawn as a glyph like the italic mark and as tall: the U stands on 6 to 15, the line under it at 18.
export const UnderlineGlyph = glyph(<path d="M8.5 6v5.5a3.5 3.5 0 0 0 7 0V6M7.5 18h9" />);

// A face for the emoji tool, as tall as the italic and underline marks: a circle on 12 12, two eyes and a smile.
export const FaceGlyph = glyph(
  <>
    <circle cx="12" cy="12" r="7.25" />
    <path d="M9.5 10v.5M14.5 10v.5M8.75 13.75a4 4 0 0 0 6.5 0" />
  </>,
);

// A pencil with its line under the tip: the edit dot's mark.
export const PencilGlyph = glyph(<path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" />);

// As tall as the camera and LinkedIn's square: 18.5 with the stroke, and 21.5 wide.
export const EmailGlyph = glyph(
  <>
    <rect x="2" y="3.5" width="20" height="17" rx="2" />
    <path d="M2.5 5.75l9.5 7.25 9.5-7.25" />
  </>,
);

/** A magnifying glass with a plus in it: the button that opens an image larger (the lightbox). */
export const MagnifierGlyph = glyph(
  <>
    <circle cx="10.5" cy="10.5" r="6.5" />
    <path d="M15.5 15.5 21 21M10.5 7.5v6M7.5 10.5h6" />
  </>,
);
