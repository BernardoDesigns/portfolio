import { editorResponse } from "@/lib/auth/gate";
import { readMedia } from "@/lib/media/variants";
import { getDraftStores, isMediaName, isSlug, mediaType } from "@/lib/stores";

/**
 * A draft's image, for the editor and the draft preview: /media/<slug>/<name> lands here (next.config.ts) only while
 * no published copy is in public/. Signed in only, so an unpublished image is never public.
 */
export async function GET(_request: Request, { params }: RouteContext<"/api/edit/media/[slug]/[name]">) {
  const unauthorized = await editorResponse();
  if (unauthorized) return unauthorized;
  const { slug, name } = await params;
  const bytes = isSlug(slug) && isMediaName(name) ? await readMedia(getDraftStores().media, slug, name) : null;
  if (!bytes) return new Response("Not found", { status: 404 });
  // The name is a hash of the bytes, so the file never changes; private keeps it out of shared caches.
  return new Response(new Uint8Array(bytes), {
    headers: { "content-type": mediaType(name), "cache-control": "private, max-age=31536000, immutable" },
  });
}
