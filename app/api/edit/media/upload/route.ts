import { issueSignedToken } from "@vercel/blob";
import { handleUploadPresigned, type HandleUploadPresignedBody } from "@vercel/blob/client";
import { editorResponse } from "@/lib/auth/gate";
import { isOriginalPath, MAX_ORIGINAL_BYTES, ORIGINAL_TYPES } from "@/lib/media/limits";
import { storeMode } from "@/lib/stores";

/**
 * Straight-to-Blob uploads, so an original of any size skips the 4.5 MB cap Vercel puts on a function's request body.
 * GET says which way this deployment takes uploads. POST hands the browser a short-lived presigned URL for exactly one
 * path, originals/<slug>/<uuid>.<ext>, image types only, up to MAX_ORIGINAL_BYTES. The editor then names that path to
 * ../route.ts, which optimizes it. Locally (STORE=fs) there's no Blob: the editor posts the file to ../route.ts.
 */
export async function GET() {
  const unauthorized = await editorResponse();
  if (unauthorized) return unauthorized;
  return Response.json({ mode: storeMode() === "remote" ? "blob" : "direct" });
}

const LIMITS = { allowedContentTypes: Object.keys(ORIGINAL_TYPES), maximumSizeInBytes: MAX_ORIGINAL_BYTES };
const FIFTEEN_MINUTES = 15 * 60_000;

export async function POST(request: Request) {
  const unauthorized = await editorResponse();
  if (unauthorized) return unauthorized;
  if (storeMode() !== "remote") return Response.json({ error: "Uploads go through /api/edit/media here." }, { status: 404 });
  const body = (await request.json().catch(() => null)) as HandleUploadPresignedBody | null;
  // Only the URL is handed out here. Completion is the editor's own call to ../route.ts, so no callback is asked for.
  if (body?.type !== "blob.generate-presigned-url") return Response.json({ error: "That isn't an upload request." }, { status: 400 });
  try {
    return Response.json(
      await handleUploadPresigned({
        body,
        request,
        getSignedToken: async (pathname, slug) => {
          if (!slug || !isOriginalPath(slug, pathname)) throw new Refused();
          const token = await issueSignedToken({ pathname, operations: ["put"], validUntil: Date.now() + FIFTEEN_MINUTES, ...LIMITS });
          return { token, urlOptions: { ...LIMITS, addRandomSuffix: false, allowOverwrite: false } };
        },
      }),
    );
  } catch (error) {
    if (error instanceof Refused) return Response.json({ error: "That upload isn't one of this case study's." }, { status: 400 });
    throw error;
  }
}

class Refused extends Error {}
