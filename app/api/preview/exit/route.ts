import { draftMode } from "next/headers";
import { redirect } from "next/navigation";
import { listLinkableSlugs } from "@/lib/content/repo";
import { getLockedStore, isSlug } from "@/lib/stores";

/**
 * Leaves Draft Mode. Open to anyone: turning a preview off needs no session, and it reads nothing private. Back to the
 * public page, or to /work when the study has no page (with Draft Mode off it would be a 404). A locked study has its
 * address, which asks for the password or a session again.
 */
export async function GET(request: Request) {
  (await draftMode()).disable();
  const slug = new URL(request.url).searchParams.get("slug") ?? "";
  const page = listLinkableSlugs().includes(slug) || (isSlug(slug) && (await getLockedStore().has(slug).catch(() => false)));
  redirect(page ? `/work/${slug}` : "/work");
}
