/**
 * A case study's tags: a few short words the site once used to pick related studies. The eyebrow's labels do that now
 * (Bernardo, Dec 28, 2026) and the Tags field is gone from Settings. Published studies still hold them, so the schema
 * still takes them; nothing reads them.
 */
export const MAX_TAGS = 6;
export const MAX_TAG_LENGTH = 24;

/** The first tag that repeats an earlier one, whatever its letter case. */
export function repeatedTag(tags: readonly string[]): string | undefined {
  const seen = new Set<string>();
  for (const tag of tags) {
    const key = tag.toLowerCase();
    if (seen.has(key)) return tag;
    seen.add(key);
  }
  return undefined;
}
