import { notFound, redirect } from "next/navigation";
import { editorSession } from "../auth/gate";
import { ContentError, type CaseStudy } from "../content/schema";
import { getStores, isSlug, type DraftStore, type PublishedStore } from "../stores";

type Stores = { drafts: DraftStore; published: PublishedStore };

/** Signed out goes to sign-in. Proxy does this first; every editor page asks again, the way actions do. */
async function signedIn() {
  if (!(await editorSession())) redirect("/edit/sign-in");
}

/** Every case study the editor can open: published ones, and drafts that were never published. */
export async function listForEditing(stores?: Stores): Promise<{ slug: string; draft: boolean }[]> {
  await signedIn();
  const { drafts, published } = stores ?? getStores();
  const [slugs, withDraft] = await Promise.all([published.list(), drafts.list()]);
  const drafted = new Set(withDraft.map((d) => d.slug));
  return [...new Set([...slugs, ...drafted])].sort().map((slug) => ({ slug, draft: drafted.has(slug) }));
}

/**
 * etag: the draft's, for the first save's ifMatch; null when there's no draft, so that save is ifAbsent. baseSha: the
 * published sha the draft began from, or the published page's own when opened from it; null when never published.
 */
export type Loaded = { doc: CaseStudy; source: "draft" | "published"; unreadableDraft: boolean; etag: string | null; baseSha: string | null };

/**
 * What the editor opens: the draft if there is one, else the published page. Neither, or a bad slug, is a 404.
 * A draft that no longer parses (hand-edited, or an old schema) falls back to the published page and says so.
 */
export async function loadForEditing(slug: string, stores?: Stores): Promise<Loaded> {
  await signedIn();
  if (!isSlug(slug)) notFound();
  const { drafts, published } = stores ?? getStores();
  let broken: unknown;
  const draft = await drafts.load(slug).catch((error: unknown) => {
    if (!(error instanceof ContentError || error instanceof SyntaxError)) throw error;
    broken = error;
    return null;
  });
  if (draft) return { doc: draft.doc, source: "draft", unreadableDraft: false, etag: draft.etag, baseSha: draft.doc.baseSha ?? null };
  const page = await published.read(slug);
  // An unreadable draft is still there: no etag means the first save fails with a conflict rather than overwriting it.
  if (page) return { doc: page.doc, source: "published", unreadableDraft: broken !== undefined, etag: null, baseSha: page.sha };
  if (broken) throw broken; // a draft-only study that can't be read: an error, not a 404 that hides it
  notFound();
}
