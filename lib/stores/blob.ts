import { BlobPreconditionFailedError, del, get, list, put } from "@vercel/blob";
import { checkSlug, DraftConflictError, parseDraft, serialize, slugsIn, type DraftStore } from "./types";

/**
 * Drafts in a private Vercel Blob store: drafts/<slug>.json. The SDK finds its credentials itself (OIDC with
 * BLOB_STORE_ID on Vercel, or BLOB_READ_WRITE_TOKEN), so nothing secret passes through here.
 */
const PREFIX = "drafts/";
const key = (slug: string) => `${PREFIX}${checkSlug(slug)}.json`;

async function conflictOnStale<T>(slug: string, write: () => Promise<T>): Promise<T> {
  try {
    return await write();
  } catch (error) {
    if (error instanceof BlobPreconditionFailedError) throw new DraftConflictError(slug);
    throw error;
  }
}

export function blobDraftStore(): DraftStore {
  return {
    async load(slug) {
      // Straight from origin: a cached copy could be an older draft than the one just saved.
      const found = await get(key(slug), { access: "private", useCache: false });
      if (!found || found.statusCode !== 200) return null;
      const raw: unknown = await new Response(found.stream).json();
      return { doc: parseDraft(slug, raw, `draft ${slug}`), etag: found.blob.etag };
    },
    async save(slug, raw, options) {
      const body = serialize(parseDraft(slug, raw, `draft ${slug}`));
      const result = await conflictOnStale(slug, () =>
        put(key(slug), body, {
          access: "private",
          contentType: "application/json",
          addRandomSuffix: false,
          // ifMatch implies overwrite; without it a save always replaces the draft.
          ...(options?.ifMatch ? { ifMatch: options.ifMatch } : { allowOverwrite: true }),
        }),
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
      await conflictOnStale(slug, () => del(key(slug), options?.ifMatch ? { ifMatch: options.ifMatch } : undefined));
    },
  };
}
