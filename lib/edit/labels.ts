"use server";

import { requireEditor } from "../auth/gate";
import { cleanLabel, hasLabel, labelsProblem, withoutLabel } from "../content/labels";
import { ContentError, type CaseStudy } from "../content/schema";
import { DraftConflictError, getStores, PublishConflictError, SHELF_MAX, type Commit } from "../stores";
import { onPreview, PREVIEW_CHANGE } from "./preview";
import { isProtected, offEditor } from "./slugs";

/** changed: the studies the label came off, by slug. commit: the one that took it off the site; null when no published study carried it. */
export type RemoveLabelResult = { ok: true; changed: string[]; commit: string | null } | { ok: false; error: string };

const strip = <Doc extends CaseStudy>(doc: Doc, label: string): Doc => {
  const { labels: had, ...props } = doc.root.props;
  const labels = withoutLabel(had ?? [], label);
  return { ...doc, root: { ...doc.root, props: labels.length ? { ...props, labels } : props } };
};

export type ShelveResult = { ok: true; label: string } | { ok: false; error: string };

/**
 * Keeps a new label on the shelf (Bernardo, Dec 26, 2026: "when adding a tag it should not automatically be checked"):
 * typed into a picker, it is offered there and in every other study's picker, ticked on none. Nothing is committed and
 * nothing builds: the shelf is kept with the drafts. One already kept answers in the spelling it has there.
 */
export async function shelveLabel(typed: unknown): Promise<ShelveResult> {
  await requireEditor();
  const label = typeof typed === "string" ? cleanLabel(typed) : "";
  if (!label) return { ok: false, error: "That isn't a label." };
  const why = labelsProblem([label]);
  if (why) return { ok: false, error: why };
  try {
    const { labels } = getStores();
    const kept = await labels.load();
    const there = kept.find((each) => each.toLowerCase() === label.toLowerCase());
    if (there) return { ok: true, label: there };
    if (kept.length >= SHELF_MAX) return { ok: false, error: `That is ${SHELF_MAX} labels. Delete one you don't use first.` };
    await labels.save([...kept, label]);
    return { ok: true, label };
  } catch (error) {
    console.error(`new label: ${(error as Error).message}`);
    return { ok: false, error: "Couldn't keep the label: storage didn't answer. Try again." };
  }
}

/**
 * Deletes a label (Bernardo, Dec 26, 2026: "Remove and publish now"). A label is kept nowhere but on the studies that
 * carry it, so deleting it takes it off each of them: off the published files in one commit, the only edit that
 * reaches the site without Publish, and off their drafts, so a later Publish does not bring it back. A locked study's
 * private copy and its card follow the same way. `except` is the study the editor has open: it takes the label off
 * itself on the page, and its own Publish carries that. The samples the tests read stay as they are. It leaves the
 * shelf too, so no picker offers it again.
 */
export async function removeLabel(label: unknown, except?: string): Promise<RemoveLabelResult> {
  await requireEditor();
  if (onPreview()) return { ok: false, error: PREVIEW_CHANGE };
  if (typeof label !== "string" || !cleanLabel(label)) return { ok: false, error: "That isn't a label." };
  const carries = (doc: CaseStudy | undefined) => !!doc && hasLabel(doc.root.props.labels ?? [], label);
  try {
    const { drafts, published, repo, locked, labels: shelf } = getStores();
    // Off the shelf first: if the rest fails, the studies still carry it and every picker still lists it from them.
    const kept = await shelf.load();
    if (hasLabel(kept, label)) await shelf.save(withoutLabel(kept, label));
    const [live, withDraft, privately] = await Promise.all([published.list(), drafts.list(), locked.list()]);
    const drafted = new Set(withDraft.map((draft) => draft.slug));
    const slugs = [...new Set([...live, ...drafted])].filter((slug) => slug !== except && !isProtected(slug) && !offEditor(slug));
    // A study that can't be read is left alone: it lists unlabelled, so no picker offers a label from it.
    const read = await Promise.all(
      slugs.map(async (slug) => ({
        slug,
        page: live.includes(slug) ? await published.read(slug).catch(() => null) : null,
        draft: drafted.has(slug) ? await drafts.load(slug).catch(() => null) : null,
      })),
    );
    const commitOf = ({ slug, page }: (typeof read)[number]): Commit => ({
      slug,
      doc: strip(page!.doc, label) as Commit["doc"],
      expect: page!.sha,
      // Its pictures are published already, and the label names none.
      media: [],
      readMedia: async () => null,
    });
    const onSite = read.filter(({ page }) => carries(page?.doc));
    const open = onSite.filter(({ slug }) => !privately.includes(slug));
    const shas: Record<string, string> = {};
    let commit: string | null = null;
    if (open.length) {
      const made = await repo.publishHome({}, { add: open.map(commitOf), message: `labels: delete "${cleanLabel(label)}"` });
      commit = made.commit;
      Object.assign(shas, made.shas);
    }
    for (const each of onSite.filter(({ slug }) => privately.includes(slug))) {
      const made = await published.commit(commitOf(each));
      shas[each.slug] = made.sha;
      commit ??= made.commit;
    }
    const changed = new Set(Object.keys(shas));
    for (const { slug, page, draft } of read) {
      if (!draft || !(carries(draft.doc) || slug in shas)) continue;
      // A draft that began from the file as it was now begins from the file as it is, so its Publish finds no surprise.
      const base = slug in shas && draft.doc.baseSha === page?.sha ? { baseSha: shas[slug] } : {};
      try {
        await drafts.save(slug, { ...strip(draft.doc, label), ...base }, { ifMatch: draft.etag });
        changed.add(slug);
      } catch (error) {
        // Its draft moved on while this ran (another tab): nothing is overwritten there.
        if (!(error instanceof DraftConflictError)) throw error;
      }
    }
    return { ok: true, changed: [...changed], commit };
  } catch (error) {
    if (error instanceof PublishConflictError) return { ok: false, error: "A study changed on the site while this ran, so nothing was deleted. Try again." };
    if (error instanceof ContentError) return { ok: false, error: error.message };
    console.error(`delete label: ${(error as Error).message}`);
    return { ok: false, error: "Couldn't delete the label: storage didn't answer. Try again." };
  }
}
