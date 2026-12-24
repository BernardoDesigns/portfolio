import { editorSession } from "@/lib/auth/gate";
import { mayOpenLocked } from "@/lib/lock/visitor";
import { readMedia, readOrMake } from "@/lib/media/variants";
import { getDraftStores, getLockedStore, isMediaName, isSlug, mediaType } from "@/lib/stores";

/**
 * An image that isn't in public/: /media/<slug>/<name> lands here (next.config.ts) only while no published copy is.
 * Signed in, that is a draft's upload, or a locked study's image, for the editor and the draft preview. A visitor who
 * gave the password for locked studies gets a locked study's images and nothing else. Anyone else gets a 401, so an
 * unpublished or locked image is never public.
 */
export async function GET(_request: Request, { params }: RouteContext<"/api/edit/media/[slug]/[name]">) {
  const editor = Boolean(await editorSession());
  const locked = getLockedStore();
  if (!editor && !(await mayOpenLocked(locked))) return Response.json({ error: "Unauthorized" }, { status: 401, headers: { "cache-control": "private, no-store" } });
  const { slug, name } = await params;
  let bytes: Buffer | null = null;
  if (isSlug(slug) && isMediaName(name)) {
    if (editor) bytes = await readMedia(getDraftStores().media, slug, name);
    // Only what a locked study published: the private store's media folder holds nothing else.
    bytes ??= await readOrMake((file) => locked.readMedia(slug, file), name);
  }
  if (!bytes) return new Response("Not found", { status: 404, headers: { "cache-control": "private, no-store" } });
  // The name is a hash of the bytes, so the editor's browser may keep the file. A visitor's never does, and no shared
  // cache keeps either: a changed password must close a locked study's images too.
  const keep = editor ? "private, max-age=31536000, immutable" : "private, no-store";
  return new Response(new Uint8Array(bytes), { headers: { "content-type": mediaType(name), "cache-control": keep } });
}
