import { editorSession } from "@/lib/auth/gate";
import { PHOTOS_SLUG, photoMedia } from "@/lib/content/photo-roll";
import { getSiteSettings } from "@/lib/content/site";
import { mayOpenLocked } from "@/lib/lock/visitor";
import { readMedia, readOrMake } from "@/lib/media/variants";
import { getDraftStores, getLiveMedia, getLockedStore, isMediaName, isSlug, mediaType } from "@/lib/stores";

/**
 * An image that isn't in public/: /media/<slug>/<name> lands here (next.config.ts) only while no published copy is.
 * Signed in, that is a draft's upload, or a locked study's image, for the editor and the draft preview. A visitor who
 * gave the password for locked studies gets a locked study's images and nothing else. Anyone else gets a 401, so an
 * unpublished or locked image is never public.
 *
 * The photography page's published photos are the one thing here for everyone. They are kept in the media store and
 * never in the repository, which is public and keeps every file it ever held (Bernardo, Dec 26, 2026: his own storage).
 * Only a file of a photo the built site shows is served, and a shared cache may keep it: its name is a hash of its bytes.
 */
const onTheRoll = (name: string) => photoMedia(getSiteSettings().photography?.photos ?? []).includes(name);

export async function GET(_request: Request, { params }: RouteContext<"/api/edit/media/[slug]/[name]">) {
  const { slug, name } = await params;
  if (slug === PHOTOS_SLUG && isMediaName(name) && onTheRoll(name)) {
    // A preview has none of the live site's photos in its own folder: it reads them where they are, and writes nothing there.
    const live = getLiveMedia();
    const photo = (await readMedia(getDraftStores().media, slug, name)) ?? (live && ((await live.get(slug, name)) ?? (await readOrMake(async (file) => (file === name ? null : live.get(slug, file)), name))));
    if (photo) return new Response(new Uint8Array(photo), { headers: { "content-type": mediaType(name), "cache-control": "public, max-age=31536000, s-maxage=31536000, immutable" } });
  }
  const editor = Boolean(await editorSession());
  const locked = getLockedStore();
  if (!editor && !(await mayOpenLocked(locked))) return Response.json({ error: "Unauthorized" }, { status: 401, headers: { "cache-control": "private, no-store" } });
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
