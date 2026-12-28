import { editorResponse } from "@/lib/auth/gate";
import { MAX_UPLOAD_BYTES, MediaError, processImage, tooBig } from "@/lib/media/image";
import { makeCopies } from "@/lib/media/variants";
import { isOriginalPath, MAX_ORIGINAL_BYTES } from "@/lib/media/limits";
import { getDraftStores, isSlug } from "@/lib/stores";

/**
 * An image from the editor, two ways. On Vercel the browser has already sent the original straight to the private store
 * (./upload): JSON { slug, original } names it. Locally the form fields `slug` and `file` carry it. Either way it's
 * optimized here and answers { src, width, height } for the content (plus `original`, the path an edit starts from), where src is the path the image keeps once
 * published (C8 copies it to public/media/<slug>/). Refusals come back as { error }.
 */
export async function POST(request: Request) {
  const unauthorized = await editorResponse();
  if (unauthorized) return unauthorized;
  try {
    if (request.headers.get("content-type")?.startsWith("application/json")) return await fromOriginal(request);
    return await fromForm(request);
  } catch (error) {
    if (error instanceof MediaError) return Response.json({ error: error.message }, { status: error.status });
    throw error;
  }
}

async function fromOriginal(request: Request) {
  const { slug, original } = (await request.json().catch(() => ({}))) as { slug?: unknown; original?: unknown };
  if (typeof slug !== "string" || !isSlug(slug)) throw new MediaError("That isn't a case study.", 400);
  if (typeof original !== "string" || !isOriginalPath(slug, original)) throw new MediaError("That upload isn't one of this case study's.", 400);
  const bytes = await getDraftStores().media.original(original);
  if (!bytes) throw new MediaError("The upload didn't arrive. Try again.", 404);
  return store(slug, bytes, MAX_ORIGINAL_BYTES, original);
}

async function fromForm(request: Request) {
  // Refused by its declared length before the body is read: the form fields add well under 64 KB to the file.
  const length = Number(request.headers.get("content-length"));
  if (length > MAX_UPLOAD_BYTES + 65_536) throw tooBig(length);
  const form = await request.formData().catch(() => null);
  const slug = form?.get("slug");
  const file = form?.get("file");
  if (typeof slug !== "string" || !isSlug(slug)) throw new MediaError("That isn't a case study.", 400);
  if (!(file instanceof File)) throw new MediaError("No image came with the upload.", 400);
  if (file.size > MAX_UPLOAD_BYTES) throw tooBig(file.size);
  return store(slug, Buffer.from(await file.arrayBuffer()), MAX_UPLOAD_BYTES);
}

async function store(slug: string, input: Buffer, cap: number, original?: string) {
  const image = await processImage(input, cap);
  const { media } = getDraftStores();
  // The smaller sizes and AVIF copies are made now, while the bytes are in hand, so publish only has to copy them.
  const copies = await makeCopies(image.bytes, image.name, image.width, input);
  await Promise.all([{ name: image.name, bytes: image.bytes }, ...copies].map((file) => media.put(slug, file.name, file.bytes)));
  return Response.json({ src: `/media/${slug}/${image.name}`, width: image.width, height: image.height, ...(original && { original }) });
}
