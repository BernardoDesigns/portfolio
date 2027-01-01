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
import { inPublishAll, isProtected } from "./slugs";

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
  | { ok: true; sha: string; commit: string | null; draftLeft?: true; home?: HomeAlong; /** With home: the study's eye as the site has it now, for the tab to take. */ hidden?: boolean }
  | { ok: false; problems: string[]; steps?: Step[] }
  | { ok: false; conflict: true }
  | { ok: false; changed: true };

/**
 * Home's waiting changes, published with a study (Bernardo, Dec 28, 2026: "I expected the publish button on the case
 * study to also update the homepage"). commit: home's own commit, the one whose build now carries both (null: home's
 * draft matched the site already). error: the study is published and home is not, or not all of it, in words.
 */
export type HomeAlong = { commit: string | null } | { error: string };

/**
 * The index's order and eyes, the bio and the story lines wait in home's draft. A study's Publish takes them along, so
 * one press puts the study on the site where and how the index shows it in the editor. Other studies' drafts stay
 * drafts. Nothing waiting: nothing to do, and nothing said.
 */
async function homeAlong(): Promise<HomeAlong | undefined> {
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
  return went.ok ? { commit: went.commit } : { error: went.error };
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
  const went = await publishStudy(slug, { etag }, overwrite);
  if (!went.ok) return went.why;
  // Home goes too. It can write this study's file again (an eye pressed on its row), and can have done so even when
  // it then says it failed, so the sha and the eye the tab keeps for its next publish are read after it, either way.
  const along = await homeAlong();
  const back = along ? await getStores().published.read(slug).catch(() => null) : null;
  const eye = back ? { hidden: back.doc.root.props.hidden === true } : {};
  return { ok: true, sha: back?.sha ?? went.sha, commit: went.commit, ...(went.left ? { draftLeft: true as const } : {}), ...(along ? { home: along, ...eye } : {}) };
}

type Refused = Exclude<PublishResult, { ok: true }>;
/** unreadable: the stored draft can't be read. left: the draft couldn't be deleted. stays: a draft is still stored (left, or another tab saved one meanwhile). */
type StudyWent = { ok: true; sha: string; commit: string | null; left: boolean; stays: boolean; title: string } | { ok: false; why: Refused; unreadable?: true; title?: string };

/**
 * One study's stored draft, checked, committed with its media and deleted: what a study's Publish does before home goes
 * along. `which.etag`: the draft the tab last saved, and any other is a conflict. "stored": the draft as it is stored
 * now, for home's Publish all, which has no tab of that study to speak for. The caller has asked who is signed in.
 */
async function publishStudy(slug: string, which: { etag: string | null } | "stored", overwrite = false): Promise<StudyWent> {
  if (!isSlug(slug)) return { ok: false, why: { ok: false, problems: ["That isn't a case study."] } };
  if (onPreview()) return { ok: false, why: { ok: false, problems: [PREVIEW_PUBLISH] } };
  if (isProtected(slug)) return { ok: false, why: { ok: false, problems: ["Sample case studies aren't published from the editor: the tests read them. Duplicate it instead."] } };
  const { drafts, media, published, locked, home } = getStores();
  const draft = await drafts.load(slug).catch((error: unknown) => {
    if (error instanceof ContentError || error instanceof SyntaxError) return "unreadable" as const;
    throw error;
  });
  if (draft === "unreadable") return { ok: false, unreadable: true, why: { ok: false, problems: [UNREADABLE] } };
  if (!draft || (which !== "stored" && draft.etag !== which.etag)) return { ok: false, why: { ok: false, conflict: true } };
  const title = draft.doc.root.props.title || slug;
  const refused = (why: Refused): StudyWent => ({ ok: false, why, title });
  const check = await checkForPublish(draft.doc);
  if (!check.ok) return refused(check);
  if (!(await locked.has(slug))) {
    // The index shows it locked already, but until home is published this publish would go to the public repo.
    const pending = await home.load().catch((error: unknown) => {
      if (error instanceof ContentError || error instanceof SyntaxError) return null;
      throw error;
    });
    if (pending?.locked?.[slug]) return refused({ ok: false, problems: [LOCK_WAITING] });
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
      () => "gone" as const,
      (error: unknown) => {
        if (error instanceof DraftConflictError) return "another" as const;
        // The message only (Blob's own words, no token).
        console.error(`publish ${slug}: the draft wasn't deleted: ${(error as Error).message}`);
        return "left" as const;
      },
    );
    return { ok: true, sha, commit, left: left === "left", stays: left !== "gone", title };
  } catch (error) {
    if (error instanceof PublishConflictError) return refused({ ok: false, changed: true });
    if (error instanceof MissingMediaError) return refused({ ok: false, problems: [error.message] });
    // The private copy is written and the draft is kept: the same Publish again finds the copy and only does the card.
    if (error instanceof IndexSyncError) return refused({ ok: false, problems: [`It's published behind the password, but its row in the index couldn't be brought up to date (${error.why}). Publish again to finish.`] });
    throw error;
  }
}

/** A study Publish all left as a draft, and why, in the bar's words. */
export type Skipped = { slug: string; words: string };
/**
 * home: home's own draft went. went: the studies published, in the order sent; `stays`: a draft of it is still stored
 * (it couldn't be deleted, or another tab saved one meanwhile), so its row keeps its words. commits: every commit that
 * starts a build, in order; the last is the one to follow and the others are spare.
 */
export type PublishAllResult = { ok: true; home: boolean; went: { slug: string; stays: boolean }[]; skipped: Skipped[]; commits: string[] } | { ok: false; error: string };

const FIX = "Open it to fix.";
/** Why a study was left out, for the bar. null: nothing to say (its draft was gone by the time it was read). */
function skipWords(title: string, went: Extract<StudyWent, { ok: false }>): string | null {
  const { why } = went;
  const not = `"${title}" wasn't published:`;
  if (went.unreadable) return `${not} its draft can't be read. ${FIX}`;
  if ("conflict" in why) return null;
  if ("changed" in why) return `${not} the published page changed since this draft began. ${FIX}`;
  const first = why.problems[0] ?? "it isn't ready.";
  // Behind the password already, with only its row behind: "wasn't published" would be false.
  if (first.startsWith("It's published behind the password")) return `"${title}": ${first}`;
  return why.steps ? `${not} ${first} ${FIX}` : `${not} ${first}`;
}

/**
 * Home's Publish all (Bernardo, Jan 1, 2027: "I should be able to publish all the changes from there as well instead
 * of from individual pages"): home's own draft, then every study that is on the site and has a stored draft, each as
 * its own Publish would send it. Home goes first, so a lock or an eye pressed there is on the site before its study.
 * Home failing sends nothing more. A study that fails is skipped and the rest go. A draft never published stays a
 * draft, a study taken off the site stays off, and a sample is never sent. docs/specs/publish-all-from-home.md.
 */
export async function publishAll(): Promise<PublishAllResult> {
  await requireEditor();
  if (onPreview()) return { ok: false, error: PREVIEW_PUBLISH };
  const { drafts, published, locked, home } = getStores();
  // What is on the site, read before home goes: home can put a draft behind the password, and that one was no
  // study with unpublished changes when the button was pressed.
  // A list that can't be read stops the press: a study left out of it would stop waiting in silence.
  const lists = await Promise.all([published.list(), locked.list(), drafts.list()]).catch(() => null);
  if (!lists) return { ok: false, error: "Couldn't read what is waiting, so nothing was published. Try again." };
  const [inRepo, behind, stored] = lists;
  const live = new Set([...inRepo, ...behind]);
  const waiting = stored.map((draft) => draft.slug).filter((slug) => live.has(slug) && inPublishAll(slug));
  // A home draft that can't be read may hold a lock or an eye that hasn't gone yet, and a study sent past it could
  // land in the open. Nothing goes. A study's own Publish still sends that study.
  let ownDraft;
  try {
    ownDraft = await home.load();
  } catch {
    return { ok: false, error: "Home's draft couldn't be read, so nothing was published. Change something on home to start its draft again, then publish." };
  }
  const commits: string[] = [];
  if (ownDraft) {
    const { publishHome } = await import("./home");
    const sent = await publishHome("home").catch((error: unknown) => ({ ok: false as const, error: `Couldn't publish: ${(error as Error).message}` }));
    if (!sent.ok) return sent;
    if (sent.commit) commits.push(sent.commit);
  }
  // The index's order, as home's publish has just left it.
  const order = await published.order().catch(() => [] as string[]);
  const place = new Map(order.map((slug, at) => [slug, at]));
  waiting.sort((a, b) => (place.get(a) ?? order.length) - (place.get(b) ?? order.length) || a.localeCompare(b));
  const went: { slug: string; stays: boolean }[] = [];
  const skipped: Skipped[] = [];
  for (const slug of waiting) {
    // Off the site on purpose (Unpublish): a blanket press doesn't put it back. Read now: home may have just saved it.
    const now = await drafts.load(slug).catch(() => "unreadable" as const);
    if (!now) continue;
    if (now !== "unreadable" && now.doc.root.props.hidden && now.doc.root.props.offSite) continue;
    const one = await publishStudy(slug, "stored").catch((error: unknown): StudyWent => ({ ok: false, why: { ok: false, problems: [`Couldn't publish: ${(error as Error).message}`] }, ...(now === "unreadable" ? {} : { title: now.doc.root.props.title || slug }) }));
    if (one.ok) {
      went.push({ slug, stays: one.stays });
      if (one.commit) commits.push(one.commit);
      continue;
    }
    const words = skipWords(one.title ?? slug, one);
    if (words) skipped.push({ slug, words });
  }
  return { ok: true, home: ownDraft !== null, went, skipped, commits };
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
