import { useSyncExternalStore } from "react";
import type { Progress } from "../../components/editor/ProgressLine";

/**
 * Uploads under way, by what they belong to: a block's id, or HEADER for the case study's header (it holds no upload since the cover image left, Dec 25, 2026). The settings popover
 * runs an upload and writes how far it has come here; the block's frame on the canvas, another tree, reads it and draws
 * the progress line on the block (Bernardo, Dec 24, 2026: a slow upload made the page feel broken). Nothing here is
 * saved or sent: it lasts as long as the upload.
 */
export const HEADER = "header";

// An owner can have two at once (a before and after block has two file fields), so each is kept under its field.
const jobs = new Map<string, Map<string, Progress>>();
const heard = new Set<() => void>();

/** Says how far one field's upload has come, for its owner, or with no job that it is over. */
export function setUpload(owner: string, field: string, job?: Progress) {
  if (!owner) return;
  const own = jobs.get(owner);
  const now = own?.get(field);
  if (!job && !now) return;
  if (job && now && job.value === now.value && job.words === now.words) return;
  if (job) jobs.set(owner, new Map(own).set(field, job));
  else if (own!.size === 1) jobs.delete(owner);
  else jobs.set(owner, new Map([...own!].filter(([name]) => name !== field)));
  for (const hear of heard) hear();
}

const subscribe = (hear: () => void) => {
  heard.add(hear);
  return () => void heard.delete(hear);
};

/** The upload to show for an owner: the one that spoke first and is still going. The same object until it changes. */
export const uploadOf = (owner: string): Progress | undefined => jobs.get(owner)?.values().next().value;

export function useUpload(owner: string): Progress | undefined {
  return useSyncExternalStore(subscribe, () => uploadOf(owner), () => undefined);
}

/** Whether any upload is under way. Its file lands on the page when it is done, so the page can't be swapped for a look meanwhile. */
export function useUploading(): boolean {
  return useSyncExternalStore(subscribe, () => jobs.size > 0, () => false);
}

/** How a sent fraction reads, for the status line and the block: whole percents, never past 100. */
export const sendingWords = (sent: number) => `Uploading ${Math.min(100, Math.max(0, Math.floor(sent * 100)))}%`;
/** After the file has arrived the server makes its web sizes, which can't be counted. */
export const MAKING = "Making web sizes";
