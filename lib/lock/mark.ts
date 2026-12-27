/**
 * The proxy sends a locked study's address to /work/~<slug>: the same page, under a name no slug can have. No build
 * ever made a static page for it, so an older build that still has the study's own page can't answer in its place.
 */
export const LOCKED_MARK = "~";

/** The slug a marked param stands for, or undefined for a param that isn't marked. */
export const markedSlug = (param: string) => (param.startsWith(LOCKED_MARK) ? param.slice(LOCKED_MARK.length) : undefined);

/**
 * The photography page behind the password: the proxy sends /photography to /photography/~1 and /photography/N to
 * /photography/~N, names no built page has. The page there checks the visitor before it shows a photo.
 */
export const markedPage = (param: string) => (param.startsWith(LOCKED_MARK) ? param.slice(LOCKED_MARK.length) : undefined);
