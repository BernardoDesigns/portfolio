"use server";

import { requireEditor } from "../auth/gate";
import { applyFixes, fieldsOf, MAX_WORDS, parseKept, vet, wordsIn, type ReadResult } from "../content/proofread";
import { checkForPublish } from "../content/publish-checks";
import { getReader } from "../proofread/reader";
import { getStores, isSlug } from "../stores";
import { onPreview } from "./preview";
import { isProtected } from "./slugs";

const NONE: ReadResult = { ok: true, slips: [] };
const FAILED: ReadResult = { ok: false, why: "failed" };

/**
 * Reads the stored draft this tab last saved (etag) for slips, before its Publish (docs/specs/proofread-at-publish.md).
 * Only the signed-in editor can start a read. It changes nothing: every fix is a row he ticks and a button he presses.
 *
 * Nothing to show, so Publish goes on as it does today: a draft that isn't this tab's, one that can't publish yet (the
 * publish says why), a preview, a sample. "failed", so it publishes and says the words weren't checked: no reader here,
 * a locked study (its words stay behind the password, and a read would send them out), no answer. "long": past 12,000
 * words.
 */
export async function proofreadDraft(slug: string, etag: string | null): Promise<ReadResult> {
  await requireEditor();
  if (!isSlug(slug) || onPreview() || isProtected(slug)) return NONE;
  // No reader here: say so before any work is done for a read that can't happen.
  const read = getReader();
  if (!read) return FAILED;
  const { drafts, locked, home, kept } = getStores();
  // A store or a lookup that throws is no read: the publish then says the words weren't checked, and it isn't remembered
  // as a read that found nothing.
  const draft = await drafts.load(slug).catch(() => "failed" as const);
  if (draft === "failed") return FAILED;
  if (!draft || draft.etag !== etag) return NONE;
  const check = await checkForPublish(draft.doc).catch(() => "failed" as const);
  if (check === "failed") return FAILED;
  if (!check.ok) return NONE;
  // Behind the password already, or its lock pressed on home and not yet published. A home draft that can't be read
  // might hold that press, so then nothing is sent either.
  const pending = await home.load().catch(() => "unreadable" as const);
  if (pending === "unreadable" || (await locked.has(slug)) || pending?.locked?.[slug]) return FAILED;
  const fields = fieldsOf(check.doc);
  if (!fields.length) return NONE;
  if (wordsIn(fields) > MAX_WORDS) return { ok: false, why: "long" };
  // A shelf that can't be read keeps nothing back: a kept word is raised once more, which he can untick again.
  const left = await kept.load().catch(() => [] as string[]);
  try {
    // Each row is tried against the study itself before he sees it: one that can't be placed, or whose fix would move
    // where bold or a link starts or ends, is not shown.
    const slips = vet(fields, await read(slug, fields, left), left).filter((slip) => applyFixes(check.doc, [slip]).refused.length === 0);
    return { ok: true, slips: slips.map((slip, at) => ({ ...slip, id: `slip-${at + 1}` })) };
  } catch (error) {
    // Its kind only: never a word of the study, never the key.
    console.error(`proofread ${slug}: no answer (${error instanceof Error ? error.name : "unknown"})`);
    return FAILED;
  }
}

/** Words he left as written: no later read raises them, on any study. The newest 500 are kept. */
export async function keepWords(words: string[]): Promise<void> {
  await requireEditor();
  if (onPreview() || !Array.isArray(words)) return;
  const { kept } = getStores();
  const own = words.filter((word): word is string => typeof word === "string" && word.trim() !== "" && word.length <= 80).slice(0, 60);
  if (!own.length) return;
  await kept.save(parseKept([...(await kept.load()), ...own]));
}
