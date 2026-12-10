import { editorResponse } from "@/lib/auth/gate";
import { lookupVimeo } from "@/lib/media/vimeo";

/** GET ?link=<Vimeo link or id>: the video's id, hash, title, size and thumbnail, or { error } in words. */
export async function GET(request: Request) {
  const unauthorized = await editorResponse();
  if (unauthorized) return unauthorized;
  const answer = await lookupVimeo(new URL(request.url).searchParams.get("link") ?? "");
  if (!answer.ok) return Response.json({ error: answer.error }, { status: answer.status });
  return Response.json(answer.video);
}
