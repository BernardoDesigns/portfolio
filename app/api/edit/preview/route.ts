import { draftMode } from "next/headers";
import { redirect } from "next/navigation";
import { editorResponse } from "@/lib/auth/gate";
import { isSlug } from "@/lib/stores";

/** Turns on Draft Mode and opens the case study, which then shows the saved draft. Signed-in only. */
export async function GET(request: Request) {
  const denied = await editorResponse();
  if (denied) return denied;
  const slug = new URL(request.url).searchParams.get("slug") ?? "";
  if (!isSlug(slug)) return Response.json({ error: "Not a case study" }, { status: 400 });
  (await draftMode()).enable();
  // Built from a checked slug, never the raw query, so this can't redirect off the site.
  redirect(`/work/${slug}`);
}
