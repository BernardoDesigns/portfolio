"use server";

import { requireEditor } from "../auth/gate";
import { ContentError, withVisibility, type DraftDoc } from "../content/schema";
import { DraftConflictError, getStores, MissingMediaError, parseHomeChange, PublishConflictError, type HomeChange } from "../stores";
import { lockPlan, LockTrouble, publishWithLocks } from "./lock-publish";
import { onPreview, PREVIEW_PUBLISH } from "./preview";
import { isProtected } from "./slugs";
import { deleteStudy, hideStudy, type HideResult } from "./studies";

const words = (error: unknown) => (error instanceof Error ? error.message : String(error));

/** The pages that keep a draft of site settings: each its own, so a Publish on one never lands the other's edits. */
export type SitePage = "home" | "photography";
const draftOf = (page: unknown) => getStores()[page === "photography" ? "photography" : "home"];
/** A page's draft holds that page's fields alone. */
function own(page: unknown, change: unknown): unknown {
  const { photography, ...home } = (change && typeof change === "object" ? change : {}) as HomeChange;
  return page === "photography" ? { photography: photography ?? {} } : typeof change === "object" && change ? home : change;
}

/** change: the draft as kept (cleaned), which is what the page now shows. */
export type HomeSaveResult = { ok: true; change: HomeChange; savedAt: string } | { ok: false; error: string };

/**
 * Saves the home page's edits as its draft: the whole change the page holds, in place of the draft that was there.
 * Nothing reaches the site until Publish. A lock that can't be done (a study that is gone, a draft that isn't ready
 * to publish) is refused here, in plain words, so the row goes back at once.
 */
export async function saveHomeDraft(change: unknown, page: SitePage = "home"): Promise<HomeSaveResult> {
  await requireEditor();
  try {
    const { hidden, locked } = (change ?? {}) as HomeChange;
    if ([...Object.keys(hidden ?? {}), ...Object.keys(locked ?? {})].some(isProtected)) return { ok: false, error: "Sample case studies stay as they are: the tests read them." };
    if (page !== "photography") await lockPlan(parseHomeChange(own(page, change)), getStores(), true);
    const { updatedAt, ...kept } = await draftOf(page).save(own(page, change));
    return { ok: true, change: kept, savedAt: updatedAt };
  } catch (error) {
    return { ok: false, error: error instanceof ContentError || error instanceof LockTrouble ? error.message : `Couldn't save: ${words(error)}` };
  }
}

/** commit: what buildStatus follows. null: the draft matched the site already, so nothing was committed. */
export type HomePublishResult = { ok: true; commit: string | null } | { ok: false; error: string };

/**
 * Publishes the stored home draft as one commit, then deletes it. A study's own draft keeps in step with an eye that
 * was pressed: the same flag, and the new published sha as its base when it began from the old one, so its next
 * publish isn't told the page changed. A study that was never published only has its draft changed.
 * A lock press moves the study between the repo and the private store in that same commit (./lock-publish), and its
 * draft is rebased the same way. A locked study that was never published goes from its draft to the private store
 * and never to the repo. The eye of a locked study is written to its private copy, and the commit keeps its card: all
 * the repo holds of a locked study that is listed. Locking with no password set is refused.
 */
export async function publishHome(page: SitePage = "home"): Promise<HomePublishResult> {
  await requireEditor();
  if (onPreview()) return { ok: false, error: PREVIEW_PUBLISH };
  const { drafts, media, published, repo, locked } = getStores();
  const home = draftOf(page);
  try {
    const draft = await home.load();
    if (!draft) return { ok: false, error: "There's nothing to publish." };
    const pressed = [...new Set([...Object.keys(draft.hidden ?? {}), ...Object.keys(draft.locked ?? {})])];
    const before = new Map(await Promise.all(pressed.map(async (slug) => [slug, (await published.read(slug).catch(() => null))?.sha] as const)));
    const { commit, shas } = await publishWithLocks(draft, { repo, locked, drafts, media });
    for (const slug of pressed) {
      const own = await drafts.load(slug).catch(() => null);
      if (!own) continue;
      const hidden = draft.hidden?.[slug];
      const baseSha = shas[slug] && own.doc.baseSha === before.get(slug) ? shas[slug] : own.doc.baseSha;
      const props = hidden === undefined ? own.doc.root.props : withVisibility(own.doc.root.props, hidden);
      const doc: DraftDoc = { ...own.doc, root: { props }, ...(baseSha ? { baseSha } : {}) };
      await drafts.save(slug, doc, { ifMatch: own.etag }).catch((error: unknown) => {
        // On the site already; the draft another tab just saved keeps its own flag until that tab saves again.
        if (!(error instanceof DraftConflictError)) throw error;
      });
    }
    // Published either way. A draft left behind matches the site, so publishing it again commits nothing.
    await home.delete().catch((error: unknown) => console.error(`publish home: the draft wasn't deleted: ${words(error)}`));
    return { ok: true, commit };
  } catch (error) {
    if (error instanceof LockTrouble || error instanceof MissingMediaError) return { ok: false, error: error.message };
    if (error instanceof PublishConflictError) return { ok: false, error: "A case study changed on the site just now, so nothing was published. Try again." };
    return { ok: false, error: `Couldn't publish: ${words(error)}` };
  }
}

export type HomeDiscardResult = { ok: true } | { ok: false; error: string };

/** Deletes the home draft. The page then loads again, as the site has it. */
export async function discardHomeDraft(page: SitePage = "home"): Promise<HomeDiscardResult> {
  await requireEditor();
  try {
    await draftOf(page).delete();
    return { ok: true };
  } catch (error) {
    return { ok: false, error: `Couldn't discard: ${words(error)}` };
  }
}

/**
 * Takes the study out of the home draft: its eye, its lock, its place in the order. A draft with nothing left is
 * deleted. Only tidying: what was asked is done already, so a failure here is logged and nothing more.
 */
async function forget(slug: string, { eye = false, all = false }: { eye?: boolean; all?: boolean }) {
  try {
    const home = getStores().home;
    const draft = await home.load();
    if (!draft) return;
    const change: HomeChange = { ...draft };
    delete (change as { updatedAt?: string }).updatedAt;
    const without = (map?: Record<string, boolean>) => {
      if (!map || !(slug in map)) return map;
      const rest = Object.fromEntries(Object.entries(map).filter(([other]) => other !== slug));
      return Object.keys(rest).length ? rest : undefined;
    };
    const next: HomeChange = { ...change };
    if (eye || all) next.hidden = without(change.hidden);
    if (all) {
      next.locked = without(change.locked);
      if (change.order?.includes(slug)) next.order = change.order.filter((other) => other !== slug);
    }
    for (const key of ["hidden", "locked"] as const) if (next[key] === undefined) delete next[key];
    if (JSON.stringify(next) === JSON.stringify(change)) return;
    const empty = Object.keys(next).length === 0 || (Object.keys(next).length === 1 && next.order?.length === 0);
    if (empty) await home.delete();
    else await home.save(next);
  } catch (error) {
    console.error(`home draft: "${slug}" wasn't taken out of it: ${words(error)}`);
  }
}

/**
 * Unpublish, from a row of home's index: the study's page goes off the site at once (hideStudy, off the site) and it
 * stays in the editor as a draft. A press of its eye waiting in the home draft is dropped, so the next Publish there
 * can't put it back on the site.
 */
export async function unpublishFromHome(slug: string): Promise<HideResult> {
  await requireEditor();
  const result = await hideStudy(slug, true, true);
  if (result.ok) await forget(slug, { eye: true });
  return result;
}

export type HomeDeleteResult = { ok: true } | { ok: false; error: string };

/**
 * Delete, from a row of home's index: the study as it is now, published page and draft (deleteStudy). The index shows
 * no study's text, so there is no "this changed since you opened it" to ask about: the question named the study, and
 * what is there now is what goes. The home draft then forgets it, or the draft's next save would be refused for
 * naming a study that isn't one any more.
 */
export async function deleteFromHome(slug: string): Promise<HomeDeleteResult> {
  await requireEditor();
  const result = await deleteStudy(slug, null, true);
  // Off the site with its draft left behind is still gone from the index's point of view.
  if (result.ok || ("error" in result && result.error.startsWith("It's off the site"))) await forget(slug, { all: true });
  if (result.ok) return { ok: true };
  return { ok: false, error: "error" in result ? result.error : "The published page changed just now. Try again." };
}
