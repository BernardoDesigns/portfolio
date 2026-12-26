import { repeatedTag } from "./tags";

/**
 * A case study's labels (Bernardo, Dec 25, 2026): a word or two on the kind of work, shown on their own line over the
 * study's eyebrow and in its index preview. Not its tags, which match studies to each other and are never shown.
 */
export const MAX_LABELS = 3;
export const MAX_LABEL_LENGTH = 32;

/** A label as typed: trimmed, runs of spaces made one. */
export const cleanLabel = (text: string) => text.trim().replace(/\s+/g, " ");

const same = (a: string) => (b: string) => a.toLowerCase() === b.toLowerCase();

/** Whether the list carries the label, whatever its letter case. */
export const hasLabel = (labels: readonly string[], label: string) => labels.some(same(label));

/** Why a list of labels can't be kept, in words for the picker, or undefined when it can. */
export function labelsProblem(labels: readonly string[]): string | undefined {
  if (labels.length > MAX_LABELS) return `Keep it to ${MAX_LABELS} labels.`;
  const long = labels.find((label) => label.length > MAX_LABEL_LENGTH);
  if (long) return `"${long}" is too long. A label is ${MAX_LABEL_LENGTH} characters at most.`;
  const twice = repeatedTag(labels);
  return twice === undefined ? undefined : `"${twice}" is there twice.`;
}

/** The list with the label ticked or unticked. A ticked one goes to the end, so the order is the order of picking. */
export const toggleLabel = (labels: readonly string[], label: string): string[] =>
  hasLabel(labels, label) ? withoutLabel(labels, label) : [...labels, label];

/** The list without the label, whatever its letter case. */
export const withoutLabel = (labels: readonly string[], label: string): string[] => labels.filter((kept) => !same(label)(kept));

/** Every label in use across the studies, each once in its first spelling, by the alphabet. */
export function labelsInUse(lists: readonly (readonly string[] | undefined)[]): string[] {
  const all: string[] = [];
  for (const list of lists) for (const label of list ?? []) if (!hasLabel(all, label)) all.push(label);
  return all.sort((a, b) => a.localeCompare(b));
}

/** The labels as one line. */
export const labelLine = (labels: readonly string[] | undefined) => (labels ?? []).join(" · ");
