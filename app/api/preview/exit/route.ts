import { draftMode } from "next/headers";
import { redirect } from "next/navigation";
import { listLinkableSlugs } from "@/lib/content/repo";

/**
 * Leaves Draft Mode. Open to anyone: turning a preview off needs no session, and it reads nothing private. Back to the
 * public page, or to /work when the study has no page (with Draft Mode off it would be a 404).
 */
export async function GET(request: Request) {
  (await draftMode()).disable();
  const slug = new URL(request.url).searchParams.get("slug") ?? "";
  redirect(listLinkableSlugs().includes(slug) ? `/work/${slug}` : "/work");
}
