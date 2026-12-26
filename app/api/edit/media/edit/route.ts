import { editorResponse } from "@/lib/auth/gate";
import { applyRecipe, isEmptyRecipe, recipeSchema } from "@/lib/media/edit";
import sharp from "sharp";

import { isOriginalPath } from "@/lib/media/limits";
import { MediaError, processImage } from "@/lib/media/image";
import { isAnimatedName, isBaseName } from "@/lib/media/names";
import { makeCopies } from "@/lib/media/variants";
import { getDraftStores, getStores, isSlug } from "@/lib/stores";

/**
 * An image edit from the editor: JSON { slug, source, recipe }. `source` is the file the edit starts from, an original
 * upload (originals/<slug>/…) or one of the study's media bases (<hash>.webp). The recipe is applied to it, and the result
 * is stored like an upload: a new base under its hash, with its copies. Answers { src, width, height }, or { error }.
 * An empty recipe answers the source itself when it's a media base, so undoing every step costs nothing.
 */
export async function POST(request: Request) {
  const unauthorized = await editorResponse();
  if (unauthorized) return unauthorized;
  try {
    return await edit(request);
  } catch (error) {
    if (error instanceof MediaError)
      return Response.json({ error: error.message }, { status: error.status });
    throw error;
  }
}

async function edit(request: Request) {
  const body = (await request.json().catch(() => ({}))) as {
    slug?: unknown;
    source?: unknown;
    recipe?: unknown;
  };
  const { slug, source } = body;
  if (typeof slug !== "string" || !isSlug(slug))
    throw new MediaError("That isn't a case study.", 400);
  const recipe = recipeSchema.safeParse(body.recipe);
  if (!recipe.success) throw new MediaError("That edit couldn't be read.", 400);
  // An edit bakes one still image, so it would stop an animation. The editor offers none; this is the same answer in words.
  if (typeof source === "string" && isAnimatedName(source)) throw new MediaError("An animation can't be cropped or adjusted here. Change it before you upload it.", 415);
  const { media } = getDraftStores();
  const bytes = await read(slug, source);
  if (!bytes)
    throw new MediaError(
      "The image this edit starts from is gone. Replace the image, then edit it.",
      404,
    );
  if (
    isEmptyRecipe(recipe.data) &&
    typeof source === "string" &&
    isBaseName(source)
  ) {
    const { width, height } = await sharp(bytes).metadata();
    return Response.json({ src: `/media/${slug}/${source}`, width, height });
  }
  const edited = await applyRecipe(bytes, recipe.data).catch(() => {
    throw new MediaError(
      "That image couldn't be edited. Try again, or replace it.",
      422,
    );
  });
  const image = await processImage(edited, Number.MAX_SAFE_INTEGER);
  const copies = await makeCopies(image.bytes, image.name, image.width);
  await Promise.all(
    [{ name: image.name, bytes: image.bytes }, ...copies].map((file) =>
      media.put(slug, file.name, file.bytes),
    ),
  );
  return Response.json({
    src: `/media/${slug}/${image.name}`,
    width: image.width,
    height: image.height,
  });
}

/** The source's bytes: an original from the private store, or a base from the draft's media, then the published ones. */
async function read(slug: string, source: unknown): Promise<Buffer | null> {
  if (typeof source !== "string") return null;
  if (isOriginalPath(slug, source))
    return getDraftStores().media.original(source);
  if (!isBaseName(source)) return null;
  return (
    (await getDraftStores().media.get(slug, source)) ??
    (await getStores().published.readMedia(slug, source))
  );
}
