import { COPY_LINK } from "@/components/editor/PageMenu";

export { COPY_LINK };
/** The page's public address on this site. The words are the kit's (PageMenu's COPY_LINK). */
export function linkTo(path: string, origin: string = window.location.origin): string {
  return new URL(path, origin).href;
}

/** Puts the page's address on the clipboard. Answers the link, and whether it got there. */
export async function copyLink(path: string): Promise<{ ok: boolean; link: string }> {
  const link = linkTo(path);
  try {
    await navigator.clipboard.writeText(link);
    return { ok: true, link };
  } catch {
    return { ok: false, link };
  }
}
