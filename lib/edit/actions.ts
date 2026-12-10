"use server";

import { redirect } from "next/navigation";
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

/** Deletes the draft and goes back to the published page, or to the list when the study was never published. */
export async function discardDraft(slug: string): Promise<void> {
  await requireEditor();
  if (!isSlug(slug)) return;
  const { drafts, published } = getStores();
  await drafts.delete(slug);
  redirect((await published.read(slug)) ? `/edit/work/${slug}` : "/edit");
}
