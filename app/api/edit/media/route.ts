import { editorResponse } from "@/lib/auth/gate";
import { MAX_UPLOAD_BYTES, MediaError, processImage, tooBig } from "@/lib/media/image";
import { getDraftStores, isSlug } from "@/lib/stores";

/**
 * An image from the editor: form fields `slug` and `file`. Answers { src, width, height } for the content, where src
 * is the path the image keeps once published (C8 copies it to public/media/<slug>/). Refusals come back as { error }.
 */
export async function POST(request: Request) {
  const unauthorized = await editorResponse();
  if (unauthorized) return unauthorized;
  // Refused by its declared length before the body is read: the form fields add well under 64 KB to the file.
  const length = Number(request.headers.get("content-length"));
  if (length > MAX_UPLOAD_BYTES + 65_536) return Response.json({ error: tooBig(length).message }, { status: 413 });
  const form = await request.formData().catch(() => null);
  const slug = form?.get("slug");
  const file = form?.get("file");
  if (typeof slug !== "string" || !isSlug(slug)) return Response.json({ error: "That isn't a case study." }, { status: 400 });
  if (!(file instanceof File)) return Response.json({ error: "No image came with the upload." }, { status: 400 });
  try {
    if (file.size > MAX_UPLOAD_BYTES) throw tooBig(file.size);
    const image = await processImage(Buffer.from(await file.arrayBuffer()));
    await getDraftStores().media.put(slug, image.name, image.bytes);
    return Response.json({ src: `/media/${slug}/${image.name}`, width: image.width, height: image.height });
  } catch (error) {
    if (error instanceof MediaError) return Response.json({ error: error.message }, { status: error.status });
    throw error;
  }
}
