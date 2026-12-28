/**
 * A pull request's preview runs code the live site doesn't have yet, and a publish from it lands on main all the same.
 * On Dec 28, 2026 a study published from a preview carried a field main's code had never heard of, and every build of
 * the live site failed until that code was merged. So a preview keeps its own drafts and publishes nothing.
 */
export const onPreview = (env: Record<string, string | undefined> = process.env) => env.VERCEL_ENV === "preview";

export const PREVIEW_PUBLISH = "This is a preview, so nothing is published from here: it would change the live site before this version of the editor is on it. Your draft is kept. Publish from the live site once this version has shipped.";
