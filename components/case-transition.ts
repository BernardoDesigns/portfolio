/** The type a navigation carries when it opens a case study: only this one animates. */
export const CASE_OPEN = "case-open";

/** The props of the index list: on `case-open` it drains to the ground. */
export const drainProps = {
  default: "none",
  exit: { [CASE_OPEN]: "case-drain", default: "none" },
} as const;

/**
 * The header enters with the `case-pour` class on `case-open` only. Its group holds still while the headline slides in
 * and the rest of the header fades in after it, both drawn by CSS on the live header (app/globals.css).
 */
export const pourProps = {
  default: "none",
  enter: { [CASE_OPEN]: "case-pour", default: "none" },
} as const;

/** A whole case study: it enters as above, and drains as the home page does when a row at its end opens the next one. */
export const studyProps = { ...pourProps, exit: drainProps.exit } as const;
