"use server";

import { requireEditor } from "../auth/gate";
import { checkForPublish, mediaIn } from "../content/publish-checks";
import type { Step } from "../content/publish-steps";
import { readMedia } from "../media/variants";
import { ContentError } from "../content/schema";
import { fromEditorData } from "../puck/editor-data";
import {
  DraftConflictError,
  getBuildStopper,
  getDraftStores,
  getPublishedStore,
  getStores,
  isSlug,
  IndexSyncError,
  MissingMediaError,
  PublishConflictError,
  type BuildState,
  type SaveOptions,
} from "../stores";
import { stopWithRetries, type StopAnswer } from "./build-stop";
import { onPreview, PREVIEW_PUBLISH } from "./preview";
import { isProtected } from "./slugs";

export type SaveResult = { ok: true; etag: string; savedAt: string } | { ok: false; conflict: true } | { ok: false; error: string };

/**
 * Saves the editor's data as the draft. etag is the one from load or the last save: the save only lands if the stored
 * draft still has it (null: only if there's no draft yet). force skips that check: "keep mine" after a conflict.
 * baseSha is the published file's sha the draft began from (null: never published), kept with the draft for publish.
 */
export async function saveDraft(slug: string, data: unknown, etag: string | null, force = false, baseSha: string | null = null): Promise<SaveResult> {
  await requireEditor();
  if (!isSlug(slug)) return { ok: false, error: "That isn't a case study." };
  const options: SaveOptions = force ? {} : etag ? { ifMatch: etag } : { ifAbsent: true };
  try {
    const doc = { ...(fromEditorData(slug, data) as { updatedAt: string }), ...(baseSha ? { baseSha } : {}) };
    const saved = await getDraftStores().drafts.save(slug, doc, options);
    return { ok: true, etag: saved.etag, savedAt: doc.updatedAt };
  } catch (error) {
    if (error instanceof DraftConflictError) return { ok: false, conflict: true };
    if (error instanceof ContentError) return { ok: false, error: error.message };
    throw error;
  }
}

const LOCK_WAITING = "This case study's lock is waiting on the home page: until that is published, publishing here would put it in the public repo. Publish the home page first.";
const UNREADABLE = "The stored draft can't be read, so there's nothing to publish. Edit to save over it (Keep mine), or discard it.";

/**
 * sha: the published file's new sha, the next draft's baseSha. commit: what buildStatus follows; for a locked study,
 * which is written to the private store and is live at once, the commit that changed its card in the index, or null
 * when the card needed nothing and there is no build. draftLeft: the draft
 * couldn't be deleted. changed: the published file moved since the draft began. steps: the problems one by one, for the
 * editor's walk, when they come from checking the study (not from the store).
 */
export type PublishResult =
  | { ok: true; sha: string; commit: string | null; draftLeft?: true; home?: HomeAlong }
  | { ok: false; problems: string[]; steps?: Step[] }
  | { ok: false; conflict: true }
  | { ok: false; changed: true };

/**
 * Home's waiting changes, published with a study (Bernardo, Dec 28, 2026: "I expected the publish button on the case
 * study to also update the homepage"). commit: home's own commit, the one whose build now carries both (null: home's
 * draft matched the site already). hidden: the eye home's draft held for this study, now on the site, so the tab
 * that published takes it too and its next Publish does not put the old one back. error: the study is published
 * and home is not, in words.
 */
export type HomeAlong = { commit: string | null; hidden?: boolean } | { error: string };

/**
 * The index's order and eyes, the bio and the story lines wait in home's draft. A study's Publish takes them along, so
 * one press puts the study on the site where and how the index shows it in the editor. Other studies' drafts stay
 * drafts. Nothing waiting: nothing to do, and nothing said.
 */
async function homeAlong(slug: string): Promise<HomeAlong | undefined> {
  let waiting;
  try {
    waiting = await getStores().home.load();
  } catch {
    // It can't be read, so it can't be published; home's own page says what to do with it.
    return { error: "Home's draft couldn't be read." };
  }
  if (!waiting) return undefined;
  const { publishHome } = await import("./home");
  const went = await publishHome("home").catch((error: unknown) => ({ ok: false as const, error: `Couldn't publish: ${(error as Error).message}` }));
  if (!went.ok) return { error: went.error };
  const hidden = waiting.hidden?.[slug];
  return { commit: went.commit, ...(hidden === undefined ? {} : { hidden }) };
}

/**
 * Publishes the stored draft this tab last saved (etag): checks it, commits it with its media, then deletes it.
 * A draft that has moved on, or is gone, is a conflict: the tab would publish something other than what's on screen.
 * One that can't be read is a problem, not a conflict: reloading would only open the published page again.
 * overwrite skips the baseSha check, after "The published version changed since you started".
 * A locked study is published to the private store, never to the repo (the store sees to that), under the same check.
 * When the index lists it, its card in site.json follows, the private copy first; if the card's commit fails the
 * draft is kept and Publish again finishes. One whose lock is pressed but not yet published is refused: here it would
 * still go to the repo.
 */
export async function publishDraft(slug: string, etag: string | null, overwrite = false): Promise<PublishResult> {
  await requireEditor();
  if (!isSlug(slug)) return { ok: false, problems: ["That isn't a case study."] };
  if (onPreview()) return { ok: false, problems: [PREVIEW_PUBLISH] };
  if (isProtected(slug)) return { ok: false, problems: ["Sample case studies aren't published from the editor: the tests read them. Duplicate it instead."] };
  const { drafts, media, published, locked, home } = getStores();
  const draft = await drafts.load(slug).catch((error: unknown) => {
    if (error instanceof ContentError || error instanceof SyntaxError) return "unreadable" as const;
    throw error;
  });
  if (draft === "unreadable") return { ok: false, problems: [UNREADABLE] };
  if (!draft || draft.etag !== etag) return { ok: false, conflict: true };
  const check = await checkForPublish(draft.doc);
  if (!check.ok) return check;
  if (!(await locked.has(slug))) {
    // The index shows it locked already, but until home is published this publish would go to the public repo.
    const pending = await home.load().catch((error: unknown) => {
      if (error instanceof ContentError || error instanceof SyntaxError) return null;
      throw error;
    });
    if (pending?.locked?.[slug]) return { ok: false, problems: [LOCK_WAITING] };
  }
  try {
    const { sha, commit } = await published.commit({
      slug,
      doc: check.doc,
      expect: overwrite ? "any" : (draft.doc.baseSha ?? null),
      media: mediaIn(slug, check.doc),
      readMedia: (name) => readMedia(media, slug, name),
    });
    // Published either way, so a failed delete doesn't turn this into an error, but the tab says so. A draft another
    // tab saved meanwhile stays (ifMatch) and is that tab's to publish.
    const left = await drafts.delete(slug, { ifMatch: draft.etag }).then(
      () => false,
      (error: unknown) => {
        if (error instanceof DraftConflictError) return false;
        // The message only (Blob's own words, no token).
        console.error(`publish ${slug}: the draft wasn't deleted: ${(error as Error).message}`);
        return true;
      },
    );
    // Home goes too. Its commit can write this study's file again (an eye pressed on its row), so the sha the tab keeps
    // for its next publish is read after it.
    const along = await homeAlong(slug);
    const now = along && "commit" in along && along.commit ? ((await published.read(slug).catch(() => null))?.sha ?? sha) : sha;
    return { ok: true, sha: now, commit, ...(left ? { draftLeft: true as const } : {}), ...(along ? { home: along } : {}) };
  } catch (error) {
    if (error instanceof PublishConflictError) return { ok: false, changed: true };
    if (error instanceof MissingMediaError) return { ok: false, problems: [error.message] };
    // The private copy is written and the draft is kept: the same Publish again finds the copy and only does the card.
    if (error instanceof IndexSyncError) return { ok: false, problems: [`It's published behind the password, but its row in the index couldn't be brought up to date (${error.why}). Publish again to finish.`] };
    throw error;
  }
}

/** How the production build of a publish commit is going. The editor asks every 5 s after a publish. */
export async function buildStatus(commit: string): Promise<BuildState> {
  await requireEditor();
  return getPublishedStore().build(commit);
}

/**
 * Stops the production build of a publish commit, so what was published doesn't reach visitors: the site keeps showing
 * the version before. The commit stays in the repo, and the next publish's build has it.
 */
export async function stopBuild(commit: string): Promise<StopAnswer> {
  await requireEditor();
  const stop = getBuildStopper();
  if (!stop || typeof commit !== "string" || !/^[0-9a-f]{40}$/.test(commit)) return "error";
  return stopWithRetries(stop, commit);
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
