/** The type a navigation carries when it opens a case study: only this one animates. */
export const CASE_OPEN = "case-open";

/** A valid CSS identifier from the title, the same on the server and the client: `case-` and a short FNV-1a hash. */
export function headlineName(title: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < title.length; i++) hash = Math.imul(hash ^ title.charCodeAt(i), 0x01000193);
  return `case-${(hash >>> 0).toString(36)}`;
}

/** The props the row's title and the headline share: they pair by name, morph on `case-open` and do nothing otherwise. */
export const morphProps = (title: string) => ({
  name: headlineName(title),
  default: "none",
  share: { [CASE_OPEN]: "case-morph", default: "none" },
});

/** The props of the index list: on `case-open` it drains to the ground (the clicked title is lifted out by its own name). */
export const drainProps = {
  default: "none",
  exit: { [CASE_OPEN]: "case-drain", default: "none" },
} as const;

/** What pours in under the headline enters with the `case-pour` class on `case-open` only. */
export const pourProps = {
  default: "none",
  enter: { [CASE_OPEN]: "case-pour", default: "none" },
} as const;
