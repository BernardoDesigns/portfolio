import { randomUUID } from "node:crypto";
import { BlobError, BlobNotFoundError, BlobPreconditionFailedError, del, get, head, list, put } from "@vercel/blob";
import {
  checkCommit,
  checkIfMatch,
  checkReadBack,
  gitBlobSha,
  MissingMediaError,
  parseLockSettings,
  parsePublished,
  PublishConflictError,
  checkSlug,
  DraftConflictError,
  mediaKey,
  mediaType,
  parseDraft,
  serialize,
  slugsIn,
  homeDraftOf,
  parseShelf,
  parseHomeDraft,
  type DraftStore,
  type HomeDraftStore,
  type LabelShelf,
  type LockedStore,
  type MediaStore,
} from "./types";

/**
 * Drafts in a private Vercel Blob store: drafts/<slug>.json. The SDK finds its credentials itself (OIDC with
 * BLOB_STORE_ID on Vercel, or BLOB_READ_WRITE_TOKEN), so nothing secret passes through here.
 */
const PREFIX = "drafts/";

/**
 * Where a preview deployment keeps its drafts: the same private store, one folder down. A `space` is "" for the live
 * site or this for previews (see draftSpace in ./index), and goes in front of every draft and draft image path. So
 * nothing saved, uploaded or thrown away on a preview can touch a draft the live site holds.
 */
export const PREVIEW_SPACE = "preview/";

/**
 * Any failed precondition becomes DraftConflictError, as in the fs fake: a stale etag, an etag on a draft that's gone,
 * or a create-only save onto one that exists. Real Blob reports the last two as a plain BlobError ("The specified key
 * does not exist." / "already exists"), so they're matched by message. Checked with STORE_CONTRACT=remote.
 */
async function withPrecondition<T>(slug: string, conditional: boolean, write: () => Promise<T>): Promise<T> {
  try {
    return await write();
  } catch (error) {
    const stale =
      error instanceof BlobPreconditionFailedError ||
      (conditional && error instanceof BlobNotFoundError) ||
      (conditional && error instanceof BlobError && /already exists|does not exist/i.test(error.message));
    if (stale) throw new DraftConflictError(slug);
    throw error;
  }
}

/**
 * Media in the same private store: media/<slug>/<name>. Never read by public pages; publish copies it out (C8).
 * Originals (originals/<slug>/<uuid>) are not under `space`: the browser names that path itself, a published image
 * keeps it as its source, and a uuid never lands on another upload. A preview reads them but never deletes them.
 */
export function blobMediaStore(space: string = ""): MediaStore {
  return {
    async put(slug, name, bytes) {
      // The name is a hash of the bytes: overwriting one that's there writes the same image again, so it's safe.
      const options = { access: "private", contentType: mediaType(name), addRandomSuffix: false, allowOverwrite: true } as const;
      await put(`${space}media/${mediaKey(slug, name)}`, bytes, options);
    },
    async get(slug, name) {
      const found = await get(`${space}media/${mediaKey(slug, name)}`, { access: "private" });
      if (!found || found.statusCode !== 200) return null;
      return Buffer.from(await new Response(found.stream).arrayBuffer());
    },
    async original(pathname) {
      const found = await get(pathname, { access: "private", useCache: false }).catch((error: unknown) => {
        if (error instanceof BlobNotFoundError) return null;
        throw error;
      });
      if (!found || found.statusCode !== 200) return null;
      return Buffer.from(await new Response(found.stream).arrayBuffer());
    },
    async clear(slug) {
      for (const prefix of [`${space}media/${checkSlug(slug)}/`, ...(space ? [] : [`originals/${slug}/`])]) {
        let cursor: string | undefined;
        do {
          const page = await list({ prefix, cursor });
          if (page.blobs.length) await del(page.blobs.map((blob) => blob.pathname));
          cursor = page.hasMore ? page.cursor : undefined;
        } while (cursor);
      }
    },
  };
}

export function blobDraftStore(space: string = ""): DraftStore {
  const prefix = `${space}${PREFIX}`;
  const key = (slug: string) => `${prefix}${checkSlug(slug)}.json`;
  return {
    async load(slug) {
      // Straight from origin: a cached copy could be an older draft than the one just saved.
      const found = await get(key(slug), { access: "private", useCache: false });
      if (!found || found.statusCode !== 200) return null;
      const raw: unknown = await new Response(found.stream).json();
      // get answers with the weak form W/"…" of the etag put returned. Same hash; ifMatch wants the strong one.
      return { doc: parseDraft(slug, raw, `draft ${slug}`), etag: found.blob.etag.replace(/^W\//, "") };
    },
    async save(slug, raw, options = {}) {
      const body = serialize(parseDraft(slug, raw, `draft ${slug}`));
      const ifMatch = checkIfMatch(options.ifMatch);
      // ifMatch implies overwrite. ifAbsent refuses one. Neither: always replace the draft.
      const precondition = ifMatch !== undefined ? { ifMatch } : { allowOverwrite: !options.ifAbsent };
      const result = await withPrecondition(slug, ifMatch !== undefined || !!options.ifAbsent, () =>
        put(key(slug), body, { access: "private", contentType: "application/json", addRandomSuffix: false, ...precondition }),
      );
      return { etag: result.etag };
    },
    async list() {
      const drafts: { slug: string; etag: string }[] = [];
      let cursor: string | undefined;
      do {
        const page = await list({ prefix, cursor });
        const etags = new Map(page.blobs.map((blob) => [blob.pathname.slice(prefix.length), blob.etag]));
        for (const slug of slugsIn([...etags.keys()])) drafts.push({ slug, etag: etags.get(`${slug}.json`)! });
        cursor = page.hasMore ? page.cursor : undefined;
      } while (cursor);
      return drafts.sort((a, b) => a.slug.localeCompare(b.slug));
    },
    async delete(slug, options) {
      const ifMatch = checkIfMatch(options?.ifMatch);
      await withPrecondition(slug, ifMatch !== undefined, () => del(key(slug), ifMatch !== undefined ? { ifMatch } : undefined));
    },
  };
}

/** The home page's draft in the same private store: home/draft.json. The last save wins. */
const HOME = "home/draft.json";

/** key: the draft's file. The photography page keeps its own, in the same shape. */
export function blobHomeDraftStore(key: string = HOME): HomeDraftStore {
  return {
    async load() {
      const found = await get(key, { access: "private", useCache: false });
      if (!found || found.statusCode !== 200) return null;
      return parseHomeDraft(await new Response(found.stream).json());
    },
    async save(change) {
      const draft = homeDraftOf(change);
      await put(key, `${JSON.stringify(draft, null, 2)}\n`, { access: "private", contentType: "application/json", addRandomSuffix: false, allowOverwrite: true });
      return draft;
    },
    async delete() {
      await del(key);
    },
  };
}

/** The label shelf in the same private store, as one small file. `parse`: as for the local one. */
export function blobLabelShelf(key: string, parse: (raw: unknown) => string[] = parseShelf): LabelShelf {
  return {
    async load() {
      const found = await get(key, { access: "private", useCache: false }).catch((error: unknown) => {
        if (error instanceof BlobNotFoundError) return null;
        throw error;
      });
      if (!found || found.statusCode !== 200) return [];
      return parse(await new Response(found.stream).json());
    },
    async save(labels) {
      await put(key, `${JSON.stringify(parse(labels), null, 2)}\n`, { access: "private", contentType: "application/json", addRandomSuffix: false, allowOverwrite: true });
    },
  };
}

/** A private blob's bytes and etag, straight from origin, or null when it isn't there. */
async function fresh(pathname: string): Promise<{ bytes: Buffer; etag: string } | null> {
  const found = await get(pathname, { access: "private", useCache: false }).catch((error: unknown) => {
    if (error instanceof BlobNotFoundError) return null;
    throw error;
  });
  if (!found || found.statusCode !== 200) return null;
  return { bytes: Buffer.from(await new Response(found.stream).arrayBuffer()), etag: found.blob.etag.replace(/^W\//, "") };
}

/** Every pathname under a prefix. */
async function under(prefix: string): Promise<string[]> {
  const names: string[] = [];
  let cursor: string | undefined;
  do {
    const page = await list({ prefix, cursor });
    names.push(...page.blobs.map((blob) => blob.pathname));
    cursor = page.hasMore ? page.cursor : undefined;
  } while (cursor);
  return names;
}

/**
 * Locked studies in the same private store: locked/<slug>.json, their images under locked-media/<slug>/, and the
 * password's hash in locked-settings.json. Nothing here is ever public: pages and images are read through the server,
 * which checks the visitor first.
 */
const LOCKED = "locked/";
const LOCKED_MEDIA = "locked-media/";
const LOCK_SETTINGS = "locked-settings.json";
/** One empty-ish file per study known never to have been in the public repo (LockedStore.neverPublic). */
const LOCKED_NEVER = "locked-never-public/";
/** The mark that closes the whole site to visitors (LockedStore.siteClosed). Its being there is all it says. */
const SITE_CLOSED = "site-closed";
/** The mark that puts the photography page behind the password (LockedStore.photosClosed). */
const PHOTOS_CLOSED = "photos-closed";

export function blobLockedStore(): LockedStore {
  const key = (slug: string) => `${LOCKED}${checkSlug(slug)}.json`;
  const mediaPath = (slug: string, name: string) => `${LOCKED_MEDIA}${mediaKey(slug, name)}`;
  const neverKey = (slug: string) => `${LOCKED_NEVER}${checkSlug(slug)}`;
  return {
    async neverPublic(slug) {
      try {
        await head(neverKey(slug));
        return true;
      } catch (error) {
        if (error instanceof BlobNotFoundError) return false;
        throw error;
      }
    },
    async setNeverPublic(slug, never) {
      if (never) await put(neverKey(slug), "never in the public repo\n", { access: "private", contentType: "text/plain", addRandomSuffix: false, allowOverwrite: true });
      else await del(neverKey(slug));
    },
    async has(slug) {
      try {
        await head(key(slug));
        return true;
      } catch (error) {
        if (error instanceof BlobNotFoundError) return false;
        throw error;
      }
    },
    list: async () => slugsIn((await under(LOCKED)).map((pathname) => pathname.slice(LOCKED.length))),
    async read(slug) {
      const found = await fresh(key(slug));
      if (!found) return null;
      return { doc: parsePublished(slug, JSON.parse(found.bytes.toString("utf8")), `locked ${slug}`), sha: gitBlobSha(found.bytes) };
    },
    async commit(commit) {
      const body = Buffer.from(checkCommit(commit));
      const { slug, expect, media, readMedia } = commit;
      const current = await fresh(key(slug));
      if (expect !== "any" && (current ? gitBlobSha(current.bytes) : null) !== expect) throw new PublishConflictError(slug);
      const stored = new Set(await under(`${LOCKED_MEDIA}${slug}/`));
      for (const name of media) {
        if (stored.has(mediaPath(slug, name))) continue;
        const bytes = await readMedia(name);
        if (!bytes) throw new MissingMediaError(slug, name);
        await put(mediaPath(slug, name), bytes, { access: "private", contentType: mediaType(name), addRandomSuffix: false, allowOverwrite: true });
        checkReadBack(`The image /media/${slug}/${name}`, bytes, (await fresh(mediaPath(slug, name)))?.bytes ?? null);
      }
      // The doc that was compared is the one replaced: a write in between fails the etag, or the create.
      const precondition = current ? { ifMatch: current.etag } : { allowOverwrite: expect === "any" };
      await put(key(slug), body, { access: "private", contentType: "application/json", addRandomSuffix: false, ...precondition }).catch((error: unknown) => {
        const moved = error instanceof BlobPreconditionFailedError || (error instanceof BlobError && /already exists|does not exist/i.test(error.message));
        throw moved ? new PublishConflictError(slug) : error;
      });
      checkReadBack(`${slug}.json`, body, (await fresh(key(slug)))?.bytes ?? null);
      return { sha: gitBlobSha(body) };
    },
    readMedia: async (slug, name) => (await fresh(mediaPath(slug, name)))?.bytes ?? null,
    async remove(slug) {
      await del(key(slug));
      const images = await under(`${LOCKED_MEDIA}${slug}/`);
      if (images.length) await del(images);
      await del(neverKey(slug));
    },
    async settings() {
      const found = await fresh(LOCK_SETTINGS);
      try {
        return found ? parseLockSettings(JSON.parse(found.bytes.toString("utf8"))) : null;
      } catch {
        return null;
      }
    },
    async setPassword(hash) {
      const settings = { hash, version: randomUUID() };
      await put(LOCK_SETTINGS, `${JSON.stringify(settings, null, 2)}\n`, { access: "private", contentType: "application/json", addRandomSuffix: false, allowOverwrite: true });
      return settings;
    },
    async siteClosed() {
      try {
        await head(SITE_CLOSED);
        return true;
      } catch (error) {
        if (error instanceof BlobNotFoundError) return false;
        throw error;
      }
    },
    async setSiteClosed(closed) {
      if (closed) await put(SITE_CLOSED, "closed to visitors\n", { access: "private", contentType: "text/plain", addRandomSuffix: false, allowOverwrite: true });
      else await del(SITE_CLOSED);
    },
    async photosClosed() {
      try {
        await head(PHOTOS_CLOSED);
        return true;
      } catch (error) {
        if (error instanceof BlobNotFoundError) return false;
        throw error;
      }
    },
    async setPhotosClosed(closed) {
      if (closed) await put(PHOTOS_CLOSED, "behind the password\n", { access: "private", contentType: "text/plain", addRandomSuffix: false, allowOverwrite: true });
      else await del(PHOTOS_CLOSED);
    },
  };
}
