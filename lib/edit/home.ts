"use server";

import { requireEditor } from "../auth/gate";
import { ContentError, withVisibility, type DraftDoc } from "../content/schema";
import { DraftConflictError, getStores, type HomeChange } from "../stores";
import { isProtected } from "./slugs";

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
 * Nothing reaches the site until Publish.
 */
export async function saveHomeDraft(change: unknown, page: SitePage = "home"): Promise<HomeSaveResult> {
  await requireEditor();
  try {
    const hidden = Object.keys((change as HomeChange | null)?.hidden ?? {});
    if (hidden.some(isProtected)) return { ok: false, error: "Sample case studies stay as they are: the tests read them." };
    const { updatedAt, ...kept } = await draftOf(page).save(own(page, change));
    return { ok: true, change: kept, savedAt: updatedAt };
  } catch (error) {
    return { ok: false, error: error instanceof ContentError ? error.message : `Couldn't save: ${words(error)}` };
  }
}

/** commit: what buildStatus follows. null: the draft matched the site already, so nothing was committed. */
export type HomePublishResult = { ok: true; commit: string | null } | { ok: false; error: string };

/**
 * Publishes the stored home draft as one commit, then deletes it. A study's own draft keeps in step with an eye that
 * was pressed: the same flag, and the new published sha as its base when it began from the old one, so its next
 * publish isn't told the page changed. A study that was never published only has its draft changed.
 */
export async function publishHome(page: SitePage = "home"): Promise<HomePublishResult> {
  await requireEditor();
  const { drafts, published } = getStores();
  const home = draftOf(page);
  try {
    const draft = await home.load();
    if (!draft) return { ok: false, error: "There's nothing to publish." };
    const eyes = Object.entries(draft.hidden ?? {});
    const before = new Map(await Promise.all(eyes.map(async ([slug]) => [slug, (await published.read(slug).catch(() => null))?.sha] as const)));
    const { commit, shas } = await published.publishHome(draft);
    for (const [slug, hidden] of eyes) {
      const own = await drafts.load(slug).catch(() => null);
      if (!own) continue;
      const baseSha = shas[slug] && own.doc.baseSha === before.get(slug) ? shas[slug] : own.doc.baseSha;
      const doc: DraftDoc = { ...own.doc, root: { props: withVisibility(own.doc.root.props, hidden) }, ...(baseSha ? { baseSha } : {}) };
      await drafts.save(slug, doc, { ifMatch: own.etag }).catch((error: unknown) => {
        // On the site already; the draft another tab just saved keeps its own flag until that tab saves again.
        if (!(error instanceof DraftConflictError)) throw error;
      });
    }
    // Published either way. A draft left behind matches the site, so publishing it again commits nothing.
    await home.delete().catch((error: unknown) => console.error(`publish home: the draft wasn't deleted: ${words(error)}`));
    return { ok: true, commit };
  } catch (error) {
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
