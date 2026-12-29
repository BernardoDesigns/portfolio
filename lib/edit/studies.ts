"use server";

import { requireEditor } from "../auth/gate";
import { startingPlacement } from "../content/layout";
import { CURRENT_SCHEMA_VERSION } from "../content/migrations";
import { mediaIn } from "../content/publish-checks";
import { readOrMake } from "../media/variants";
import { ContentError, withVisibility, type DraftDoc } from "../content/schema";
import { cleanLines, DraftConflictError, getStores, IndexSyncError, isSlug, PublishConflictError, syncIndex } from "../stores";
import { onPreview, PREVIEW_CHANGE } from "./preview";
import { isProtected, slugify, uniqueSlug } from "./slugs";

/** to: where the editor goes next, with a full load. error: words for the layer slot. */
export type StudyResult = { ok: true; to: string } | { ok: false; error: string };
/** changed: the published file isn't the one this draft began from; delete again with anyway to remove it as it is. */
export type DeleteResult = StudyResult | { ok: false; changed: true };

/** commit: the commit that carries the new order, for the build poll. */
export type OrderResult = { ok: true; commit: string } | { ok: false; error: string };

/** Sets the order the index lists case studies in, on the site straight away: one commit to content/site.json. */
export async function reorderStudies(slugs: string[]): Promise<OrderResult> {
  await requireEditor();
  if (onPreview()) return { ok: false, error: PREVIEW_CHANGE };
  if (!Array.isArray(slugs) || !slugs.every((slug) => typeof slug === "string" && isSlug(slug)) || new Set(slugs).size !== slugs.length) {
    return { ok: false, error: "That isn't a list of case studies." };
  }
  try {
    return { ok: true, ...(await getStores().published.setOrder(slugs)) };
  } catch (error) {
    return { ok: false, error: `Couldn't save the order: ${words(error)}` };
  }
}

/**
 * Sets the home page's sentence, on the site straight away: one commit to content/site.json. One line of plain words,
 * of any length; empty is allowed and leaves the line out.
 */
export async function saveSentence(sentence: string): Promise<OrderResult> {
  await requireEditor();
  if (onPreview()) return { ok: false, error: PREVIEW_CHANGE };
  if (typeof sentence !== "string") return { ok: false, error: "That isn't a sentence." };
  try {
    return { ok: true, ...(await getStores().published.setSentence(sentence)) };
  } catch (error) {
    return { ok: false, error: `Couldn't save the sentence: ${words(error)}` };
  }
}

/** lines: the lines as kept. */
export type LinesResult = { ok: true; commit: string; lines: string[] } | { ok: false; error: string };

/**
 * Sets the home page's scrub story lines, on the site straight away: one commit to content/site.json. An emptied line
 * is dropped; one line at least, six at most, 40 characters each.
 */
export async function saveLines(lines: string[]): Promise<LinesResult> {
  await requireEditor();
  if (onPreview()) return { ok: false, error: PREVIEW_CHANGE };
  if (!Array.isArray(lines) || !lines.every((line) => typeof line === "string")) return { ok: false, error: "Those aren't story lines." };
  try {
    const clean = cleanLines(lines);
    return { ok: true, ...(await getStores().published.setLines(clean)), lines: clean };
  } catch (error) {
    return { ok: false, error: `Couldn't save the story: ${words(error)}` };
  }
}

const NOT_A_STUDY = { ok: false as const, error: "That isn't a case study." };
const words = (error: unknown) => (error instanceof Error ? error.message : String(error));
/** A stored file that can't be parsed, as opposed to storage that didn't answer. */
const unreadable = (error: unknown) => error instanceof ContentError || error instanceof SyntaxError;

/** commit: the commit that carries it, for the build poll. null: only a draft changed, nothing on the site did. */
export type HideResult = { ok: true; commit: string | null } | { ok: false; error: string };

/**
 * Hides the study from the site, or shows it again, straight away: the published file with only `hidden` changed, as
 * one commit. A draft keeps in step: the same flag, and the new published sha as its base when it began from the old
 * one, so its next publish isn't told the page changed. A study that was never published only has its draft changed.
 * A hidden study leaves the index and keeps its link. offSite (Unpublish) takes the page down as well.
 * A locked study's flag is written to its private copy first; then one commit adds or drops its card in site.json,
 * which is all the repo holds of it. If that commit fails the page is already as asked (an unpublished one is off the
 * site at once) and the same press again finishes the index.
 */
export async function hideStudy(slug: string, hidden: boolean, offSite = false): Promise<HideResult> {
  await requireEditor();
  if (onPreview()) return { ok: false, error: PREVIEW_CHANGE };
  if (!isSlug(slug) || typeof hidden !== "boolean" || typeof offSite !== "boolean") return NOT_A_STUDY;
  if (isProtected(slug)) return { ok: false, error: "Sample case studies stay as they are: the tests read them." };
  const { drafts, published, repo, locked } = getStores();
  try {
    const [page, draft] = await Promise.all([
      published.read(slug),
      drafts.load(slug).catch((error: unknown) => {
        if (unreadable(error)) return null;
        throw error;
      }),
    ]);
    if (!page && !draft) return NOT_A_STUDY;
    let landed: { sha: string; commit: string | null } | null = null;
    /** A locked study's copy took the flag, but its card's commit failed: the draft still keeps in step, then this is said. */
    let index = null as IndexSyncError | null;
    const now = page?.doc.root.props;
    if (page && now && (now.hidden !== hidden || (hidden && Boolean(now.offSite) !== offSite))) {
      const doc = { ...page.doc, updatedAt: new Date().toISOString(), root: { props: withVisibility(now, hidden, offSite) } };
      try {
        landed = await published.commit({ slug, doc, expect: page.sha, media: [], readMedia: async () => null });
      } catch (error) {
        if (!(error instanceof IndexSyncError) || !error.sha) throw error;
        index = error;
        landed = { sha: error.sha, commit: null };
      }
    } else if (page && (await locked.has(slug))) {
      // Its copy says so already: a press that got this far before and lost its card's commit. Only the index is left.
      const synced = await syncIndex(repo, locked).catch((error: unknown) => {
        throw new IndexSyncError(slug, words(error));
      });
      landed = { sha: page.sha, commit: synced.commit };
    }
    if (draft) {
      const baseSha = landed && draft.doc.baseSha === page?.sha ? landed.sha : draft.doc.baseSha;
      const doc: DraftDoc = { ...draft.doc, root: { props: withVisibility(draft.doc.root.props, hidden, offSite) }, ...(baseSha ? { baseSha } : {}) };
      await drafts.save(slug, doc, { ifMatch: draft.etag }).catch((error: unknown) => {
        // On the site already; the draft another tab just saved keeps its own flag until that tab saves again.
        if (!(error instanceof DraftConflictError)) throw error;
      });
    }
    if (index) throw index;
    return { ok: true, commit: landed?.commit ?? null };
  } catch (error) {
    if (error instanceof PublishConflictError) return { ok: false, error: "The published page changed just now. Try again." };
    if (error instanceof IndexSyncError) {
      const done = offSite ? "Its page is offline" : hidden ? "It's hidden" : "It's listed";
      return { ok: false, error: `${done}, but its row in the index couldn't be brought up to date (${error.why}). ${offSite ? "Unpublish again" : "Try again"} to finish.` };
    }
    return { ok: false, error: `Couldn't ${hidden ? "hide" : "show"} it: ${words(error)}` };
  }
}

/**
 * Saves make(slug) as a new draft under the first slug from base that no published or draft study has. ifAbsent, so
 * two at once can't land on the same slug: the loser takes the next one. before(slug) runs first (a copy's media).
 */
async function saveNew(base: string, make: (slug: string) => DraftDoc, before?: (slug: string) => Promise<void>) {
  const { drafts, published } = getStores();
  const [slugs, drafted] = await Promise.all([published.list(), drafts.list()]);
  const taken = new Set([...slugs, ...drafted.map((d) => d.slug)]);
  for (let attempt = 0; attempt < 5; attempt++) {
    const slug = uniqueSlug(base, taken);
    await before?.(slug);
    try {
      await drafts.save(slug, make(slug), { ifAbsent: true });
      return slug;
    } catch (error) {
      if (!(error instanceof DraftConflictError)) throw error;
      taken.add(slug);
    }
  }
  throw new Error("No free slug after five tries.");
}

const EMPTY_DOC = { type: "doc" as const, content: [{ type: "paragraph" as const }] };

/** A hidden draft with the header fields and one empty text block. Nothing reaches GitHub until Publish. */
export async function createStudy(title: string): Promise<StudyResult> {
  await requireEditor();
  const name = typeof title === "string" ? title.trim() : "";
  if (!name) return { ok: false, error: "Give it a title first." };
  const slug = await saveNew(slugify(name), (slug) => ({
    schemaVersion: CURRENT_SCHEMA_VERSION,
    slug,
    updatedAt: new Date().toISOString(),
    root: {
      props: {
        title: name,
        client: "",
        role: "",
        year: new Date().getFullYear(),
        summary: EMPTY_DOC,
        tags: [],
        order: 0,
        hidden: true,
        seo: { title: "", description: "", ogImage: null },
      },
    },
    // The starting text sits on a new text block's columns, stored, so the page draws it where the canvas does.
    content: [{ type: "RichText", props: { id: "text-1", doc: EMPTY_DOC, placement: startingPlacement("RichText") } }],
    zones: {},
  }));
  return { ok: true, to: `/edit/work/${slug}` };
}

/**
 * Copies the study as the editor shows it (its draft, else the published page) to <slug>-copy: a hidden draft titled
 * "Copy of …", its images copied to the new slug so they still show. Every image is read before anything is written.
 */
export async function duplicateStudy(slug: string): Promise<StudyResult> {
  await requireEditor();
  if (!isSlug(slug)) return NOT_A_STUDY;
  const { drafts, media, published } = getStores();
  // An unreadable draft: the editor shows the published page, so that's what's copied. Storage that doesn't answer
  // throws, rather than quietly copying an older version.
  const draft = await drafts.load(slug).catch((error: unknown) => {
    if (unreadable(error)) return null;
    throw error;
  });
  const source = draft?.doc ?? (await published.read(slug))?.doc;
  if (!source) return { ok: false, error: "There's nothing saved to copy yet." };
  const images = await Promise.all(
    mediaIn(slug, source).map(async (name) => [name, await readOrMake(async (file) => (await media.get(slug, file)) ?? (await published.readMedia(slug, file)), name)] as const),
  );
  const missing = images.find(([, bytes]) => !bytes);
  if (missing) return { ok: false, error: `Couldn't copy the image /media/${slug}/${missing[0]}, so nothing was copied.` };
  const to = await saveNew(
    `${slug}-copy`,
    (copy) => {
      const doc: DraftDoc = JSON.parse(JSON.stringify(source).replaceAll(`"/media/${slug}/`, `"/media/${copy}/`));
      delete doc.baseSha;
      const props = { ...withVisibility(doc.root.props, true), title: `Copy of ${source.root.props.title}` };
      return { ...doc, slug: copy, updatedAt: new Date().toISOString(), root: { props } };
    },
    async (copy) => {
      for (const [name, bytes] of images) await media.put(copy, name, bytes!);
    },
  );
  return { ok: true, to: `/edit/work/${to}` };
}

/**
 * Deletes the study. Published: one commit removes its JSON and public/media/<slug>/, guarded like publish: baseSha is
 * the published sha this tab's draft began from, and a different one answers changed, unless anyway (the person saw
 * that and chose to delete what's there now). Then the draft, and its uploaded media. The commit goes first, so a
 * failure there leaves everything as it was. A locked study: the commit drops its card from site.json, then its
 * private copy goes. Git keeps what was ever committed: the question that leads here says so (studyFacts).
 */
export async function deleteStudy(slug: string, baseSha: string | null, anyway = false): Promise<DeleteResult> {
  await requireEditor();
  if (!isSlug(slug)) return NOT_A_STUDY;
  const { drafts, media, published } = getStores();
  try {
    const page = await published.read(slug).catch((error: unknown) => {
      if (unreadable(error)) throw new Error("the published file can't be read. Fix or remove it in GitHub.");
      throw error;
    });
    if (page) {
      if (onPreview()) return { ok: false, error: PREVIEW_CHANGE };
      if (isProtected(slug)) return { ok: false, error: "Sample case studies stay put: the tests read them." };
      if (!anyway && page.sha !== baseSha) return { ok: false, changed: true };
      await published.remove(slug, page.sha);
    }
    try {
      await drafts.delete(slug);
    } catch (error) {
      const said = words(error);
      return { ok: false, error: page ? `It's off the site, but its draft is still here (${said}). Delete again to clear it.` : `Couldn't delete the draft: ${said}` };
    }
  } catch (error) {
    // The file moved between the read and the commit: as good as changed.
    if (error instanceof PublishConflictError) return { ok: false, changed: true };
    return { ok: false, error: `Couldn't delete it: ${words(error)}` };
  }
  // The study is gone either way; images left in private storage are only tidied up.
  await media.clear(slug).catch((error: unknown) => console.error(`delete ${slug}: media not cleared: ${words(error)}`));
  return { ok: true, to: "/edit" };
}

export type StudyFacts = { locked: boolean; never: boolean };

/**
 * What the Page menu's questions need to tell the truth (Bernardo, Dec 24, 2026). locked: the study is in the private
 * store, so Unpublish leaves no text or images in the public repo. never: nothing of it was ever in the public repo,
 * known for sure: a draft that began from nothing and was never published, or a locked study that went from such a
 * draft straight to the private store, hidden, and was never unlocked or listed since (the store's mark). Any doubt,
 * any failure, and a study that isn't there answer the cautious way: not locked, not never.
 */
export async function studyFacts(slug: string): Promise<StudyFacts> {
  await requireEditor();
  const doubt: StudyFacts = { locked: false, never: false };
  if (!isSlug(slug)) return doubt;
  const { drafts, repo, locked } = getStores();
  try {
    // A file in the repo, readable or not, settles it. So does a lock that stopped halfway and left one behind.
    const inRepo = (await repo.list()).includes(slug);
    if (await locked.has(slug)) return { locked: !inRepo, never: !inRepo && (await locked.neverPublic(slug)) };
    if (inRepo) return doubt;
    const draft = await drafts.load(slug);
    return { locked: false, never: draft !== null && !draft.doc.baseSha };
  } catch {
    return doubt;
  }
}
