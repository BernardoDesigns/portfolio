import { notFound, redirect } from "next/navigation";
import { editorSession } from "../auth/gate";
import type { CaseStudy } from "../content/schema";
import { getStores, isSlug, type DraftStore, type PublishedStore } from "../stores";

type Stores = { drafts: DraftStore; published: PublishedStore };

/** Signed out goes to sign-in. Proxy does this first; every editor page asks again, the way actions do. */
async function signedIn() {
  if (!(await editorSession())) redirect("/edit/sign-in");
}

/** Every case study the editor can open: published ones, and drafts that were never published. */
export async function listForEditing(stores: Stores = getStores()): Promise<{ slug: string; draft: boolean }[]> {
  await signedIn();
  const [published, drafts] = await Promise.all([stores.published.list(), stores.drafts.list()]);
  const withDraft = new Set(drafts.map((d) => d.slug));
  return [...new Set([...published, ...withDraft])].sort().map((slug) => ({ slug, draft: withDraft.has(slug) }));
}

/** What the editor opens: the draft if there is one, else the published page. Neither, or a bad slug, is a 404. */
export async function loadForEditing(slug: string, stores: Stores = getStores()): Promise<{ doc: CaseStudy; source: "draft" | "published" }> {
  await signedIn();
  if (!isSlug(slug)) notFound();
  const draft = await stores.drafts.load(slug);
  if (draft) return { doc: draft.doc, source: "draft" };
  const published = await stores.published.read(slug);
  if (published) return { doc: published.doc, source: "published" };
  notFound();
}
