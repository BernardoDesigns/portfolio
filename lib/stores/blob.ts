import { BlobError, BlobNotFoundError, BlobPreconditionFailedError, del, get, list, put } from "@vercel/blob";
import {
  checkIfMatch,
  checkSlug,
  DraftConflictError,
  mediaKey,
  mediaType,
  parseDraft,
  serialize,
  slugsIn,
  homeDraftOf,
  parseHomeDraft,
  type DraftStore,
  type HomeDraftStore,
  type MediaStore,
} from "./types";

/**
 * Drafts in a private Vercel Blob store: drafts/<slug>.json. The SDK finds its credentials itself (OIDC with
 * BLOB_STORE_ID on Vercel, or BLOB_READ_WRITE_TOKEN), so nothing secret passes through here.
 */
const PREFIX = "drafts/";
const key = (slug: string) => `${PREFIX}${checkSlug(slug)}.json`;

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

/** Media in the same private store: media/<slug>/<name>. Never read by public pages; publish copies it out (C8). */
export function blobMediaStore(): MediaStore {
  return {
    async put(slug, name, bytes) {
      // The name is a hash of the bytes: overwriting one that's there writes the same image again, so it's safe.
      const options = { access: "private", contentType: mediaType(name), addRandomSuffix: false, allowOverwrite: true } as const;
      await put(`media/${mediaKey(slug, name)}`, bytes, options);
    },
    async get(slug, name) {
      const found = await get(`media/${mediaKey(slug, name)}`, { access: "private" });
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
      for (const prefix of [`media/${checkSlug(slug)}/`, `originals/${slug}/`]) {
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

export function blobDraftStore(): DraftStore {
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
        const page = await list({ prefix: PREFIX, cursor });
        const etags = new Map(page.blobs.map((blob) => [blob.pathname.slice(PREFIX.length), blob.etag]));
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
