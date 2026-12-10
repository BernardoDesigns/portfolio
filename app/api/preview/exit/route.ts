import { draftMode } from "next/headers";
import { redirect } from "next/navigation";
import { isSlug } from "@/lib/stores";

/** Leaves Draft Mode. Open to anyone: turning a preview off needs no session, and it reads nothing. */
export async function GET(request: Request) {
  (await draftMode()).disable();
  const slug = new URL(request.url).searchParams.get("slug") ?? "";
  redirect(isSlug(slug) ? `/work/${slug}` : "/work");
}
