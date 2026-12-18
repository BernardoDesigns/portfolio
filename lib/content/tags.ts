/**
 * A case study's tags: a few short words the site uses to pick related studies ("More like this", "Something
 * different"). Never a taxonomy to browse, so the list stays small.
 */
export const MAX_TAGS = 6;
export const MAX_TAG_LENGTH = 24;

/** Why a list of tags can't be kept, in words for the Settings field, or undefined when it can. */
export function tagsProblem(tags: readonly string[]): string | undefined {
  if (tags.length > MAX_TAGS) return `Keep it to ${MAX_TAGS} tags.`;
  const long = tags.find((tag) => tag.length > MAX_TAG_LENGTH);
  if (long) return `"${long}" is too long. A tag is ${MAX_TAG_LENGTH} characters at most.`;
  const twice = repeatedTag(tags);
  return twice === undefined ? undefined : `"${twice}" is there twice.`;
}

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

/** Tags as typed in one field, separated by commas: trimmed, runs of spaces made one, empty ones dropped. */
export function tagsFromText(text: string): string[] {
  return text
    .split(",")
    .map((tag) => tag.trim().replace(/\s+/g, " "))
    .filter(Boolean);
}

/** The field's text for a study's tags. */
export const tagsToText = (tags: readonly string[] | undefined) => (tags ?? []).join(", ");
