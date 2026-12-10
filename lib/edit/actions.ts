"use server";

import { requireEditor } from "../auth/gate";
import { ContentError } from "../content/schema";
import { fromEditorData } from "../puck/editor-data";
import { DraftConflictError, getStores, isSlug, type SaveOptions } from "../stores";

export type SaveResult = { ok: true; etag: string; savedAt: string } | { ok: false; conflict: true } | { ok: false; error: string };

/**
 * Saves the editor's data as the draft. etag is the one from load or the last save: the save only lands if the stored
 * draft still has it (null: only if there's no draft yet). force skips that check: "keep mine" after a conflict.
 */
export async function saveDraft(slug: string, data: unknown, etag: string | null, force = false): Promise<SaveResult> {
  await requireEditor();
  if (!isSlug(slug)) return { ok: false, error: "That isn't a case study." };
  const options: SaveOptions = force ? {} : etag ? { ifMatch: etag } : { ifAbsent: true };
  try {
    const doc = fromEditorData(slug, data) as { updatedAt: string };
    const saved = await getStores().drafts.save(slug, doc, options);
    return { ok: true, etag: saved.etag, savedAt: doc.updatedAt };
  } catch (error) {
    if (error instanceof DraftConflictError) return { ok: false, conflict: true };
    if (error instanceof ContentError) return { ok: false, error: error.message };
    throw error;
  }
}

export type DiscardResult = { ok: true; to: string } | { ok: false; conflict: true };

/**
 * Deletes the draft this tab last saw (etag), and says where to go: the published page, or the list when the study
 * was never published. The client navigates with a full load, so no stale editor survives to save the draft back.
 * A newer draft from another tab isn't deleted. etag null (an unreadable draft, or none) deletes whatever is there.
 */
export async function discardDraft(slug: string, etag: string | null): Promise<DiscardResult> {
  await requireEditor();
  if (!isSlug(slug)) return { ok: true, to: "/edit" };
  const { drafts, published } = getStores();
  try {
    await drafts.delete(slug, etag ? { ifMatch: etag } : {});
  } catch (error) {
    if (error instanceof DraftConflictError) return { ok: false, conflict: true };
    throw error;
  }
  return { ok: true, to: (await published.read(slug)) ? `/edit/work/${slug}` : "/edit" };
}
