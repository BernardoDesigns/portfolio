import { notFound, redirect } from "next/navigation";
import { editorSession } from "../auth/gate";
import { plainText } from "../content/card";
import { sortByOrder } from "../content/repo";
import { ContentError, type CaseStudy } from "../content/schema";
import { getStores, isSlug, type Bio, type DraftStore, type HomeChange, type HomeDraftStore, type LockedStore, type PhotographyChange, type PublishedStore } from "../stores";
import { offEditor } from "./slugs";

type Stores = { drafts: DraftStore; published: PublishedStore; home?: HomeDraftStore; photography?: HomeDraftStore; locked?: LockedStore };

/** Signed out goes to sign-in. Proxy does this first; every editor page asks again, the way actions do. */
async function signedIn() {
  if (!(await editorSession())) redirect("/edit/sign-in");
}

/** offSite: unpublished, so even its link is a 404. locked: published to the private store, and its link asks for the password. labels: the kind-of-work words the study shows, as the editor would open it. The label picker offers them to the others, and the case study end picks by them. summary: its summary's words alone, for the row's preview window; empty when the file can't be read. */
export type Listed = { slug: string; title: string; year: number; hidden: boolean; offSite: boolean; locked: boolean; labels: string[]; summary: string; status: "Draft" | "Unpublished changes" | "Published" };

/**
 * Every case study the editor can open, as the editor would open it: title and hidden from the draft if there is one.
 * Draft: never published.
 */
export async function listForEditing(stores?: Stores): Promise<Listed[]> {
  await signedIn();
  const { drafts, published, locked } = stores ?? getStores();
  // The index's order. If it can't be read the list still shows, by slug.
  const [slugs, withDraft, order, privately] = await Promise.all([published.list(), drafts.list(), published.order().catch(() => [] as string[]), locked?.list() ?? []]);
  const live = new Set(slugs);
  const lockedNow = new Set(privately);
  const drafted = new Set(withDraft.map((d) => d.slug));
  const mine = [...new Set([...slugs, ...drafted])].filter((slug) => !offEditor(slug));
  const all = sortByOrder(mine, (slug) => slug, order, (a, b) => a.localeCompare(b));
  return Promise.all(
    all.map(async (slug) => {
      // A file that can't be read (or storage that doesn't answer) lists by its slug, unlabelled: the list is how
      // you'd reach it, and nothing says it's hidden.
      const draft = drafted.has(slug) ? await drafts.load(slug).catch(() => null) : null;
      const doc = draft?.doc ?? (live.has(slug) ? (await published.read(slug).catch(() => null))?.doc : undefined);
      const status = !live.has(slug) ? "Draft" : drafted.has(slug) ? "Unpublished changes" : "Published";
      return { slug, title: doc?.root.props.title || slug, year: doc?.root.props.year ?? new Date().getFullYear(), hidden: doc?.root.props.hidden ?? false, offSite: Boolean(doc?.root.props.hidden && doc.root.props.offSite), locked: lockedNow.has(slug), labels: doc?.root.props.labels ?? [], summary: plainText(doc?.root.props.summary), status } as const;
    }),
  );
}

/** The home sentence as it is in storage now (the site's build may lag a save). Empty when none is kept or it can't be read. */
export async function sentenceForEditing(stores?: Stores): Promise<string> {
  await signedIn();
  return (stores ?? getStores()).published.sentence().catch(() => "");
}

/** The scrub story's lines as they are in storage now. Empty when none are kept or they can't be read: the page's own show. */
export async function linesForEditing(stores?: Stores): Promise<string[]> {
  await signedIn();
  return (stores ?? getStores()).published.lines().catch(() => []);
}

/**
 * change: the stored draft's edits, empty when there is none. drafted: a draft is stored. passwordSet: there is a
 * password for locked studies (yes or no, nothing else about it). The rest is as the draft leaves it.
 */
export type HomeLoaded = { studies: Listed[]; sentence: string; bio: Bio; lines: string[]; change: HomeChange; drafted: boolean; passwordSet: boolean };

/**
 * The home page as the editor opens it: the site's own, with the home draft laid over it. The draft's order comes
 * first, then any study it doesn't name, as they were. A draft that can't be read counts as none.
 */
export async function homeForEditing(stores?: Stores): Promise<HomeLoaded> {
  await signedIn();
  const all = stores ?? getStores();
  const [listed, sentence, kept, lines, draft, settings] = await Promise.all([
    listForEditing(all),
    sentenceForEditing(all),
    all.published.bio().catch((): Bio => ({})),
    linesForEditing(all),
    all.home?.load().catch(() => null) ?? null,
    all.locked?.settings().catch(() => null) ?? null,
  ]);
  const change: HomeChange = { ...draft };
  delete (change as { updatedAt?: string }).updatedAt;
  const place = new Map((change.order ?? []).map((slug, at) => [slug, at]));
  const studies = listed
    .map((study, at) => ({ study: { ...study, hidden: change.hidden?.[study.slug] ?? study.hidden, locked: change.locked?.[study.slug] ?? study.locked }, at: place.get(study.slug) ?? place.size + at }))
    .sort((a, b) => a.at - b.at)
    .map(({ study }) => study);
  // A draft's plain sentence with no formatted text of its own (saved before the bio took formatting) outranks the
  // site's formatted copy, which would show words the draft has since changed.
  const bio: Bio = { bio: change.bio ?? (change.sentence === undefined ? kept.bio : undefined), bioPlacement: change.bioPlacement ?? kept.bioPlacement };
  return { studies, sentence: change.sentence ?? sentence, bio, lines: change.lines ?? lines, change, drafted: draft !== null, passwordSet: settings !== null };
}

/** page: the photography page's settings as the draft leaves them. change: the stored draft's edits, empty when there is none. */
export type PhotographyLoaded = { page: PhotographyChange; change: HomeChange; drafted: boolean };

/** The photography page as the editor opens it: what the site keeps, with its draft laid over it. A draft that can't be read counts as none. */
export async function photographyForEditing(stores?: Stores): Promise<PhotographyLoaded> {
  await signedIn();
  const all = stores ?? getStores();
  const [site, draft] = await Promise.all([all.published.photography().catch(() => ({})), all.photography?.load().catch(() => null) ?? null]);
  const change: HomeChange = draft?.photography ? { photography: draft.photography } : {};
  return { page: { ...site, ...change.photography }, change, drafted: draft !== null };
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
  if (!isSlug(slug) || offEditor(slug)) notFound();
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
