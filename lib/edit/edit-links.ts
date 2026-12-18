import { useEffect } from "react";
import { STORY_TOLD } from "../../components/home/story-told";
import { editPathFor } from "../shortcut/edit-shortcut";
import { FOLLOWS } from "./pointer-yields";

/**
 * Where a site link leads in edit mode (docs/specs/edit-frame.md): a page of this site opens as its own editor, so the
 * bar, the footer and an index row move between pages without leaving edit mode. null for anything else (another
 * site, mail, a place on this page), which goes where it always does.
 */
export function editTwin(href: string, here: Pick<Location, "origin" | "pathname">): string | null {
  let url: URL;
  try {
    url = new URL(href, here.origin + here.pathname);
  } catch {
    return null;
  }
  if (url.origin !== here.origin || !/^https?:$/.test(url.protocol)) return null;
  // /api, /media and the like are not pages; an /edit address is already the editor's.
  if (/^\/(api|media|_next)\//.test(url.pathname)) return null;
  const page = editPathFor(url.pathname) ?? url.pathname;
  // "Story told" is the public home's own state; home in edit mode is always at rest.
  const hash = url.hash === `#${STORY_TOLD}` ? "" : url.hash;
  // A place on the page being edited: the browser scrolls there.
  return page === here.pathname && hash ? null : page + hash;
}

/**
 * Site links in `doc` (the page, or a case study's canvas) lead to the editor's side of this site: a click on one is
 * handed to `go`, which leaves once the edit in flight is saved. Links inside a block or a field belong to what is
 * being edited and are left alone, as the pointer leaves them (FOLLOWS).
 */
export function useEditLinks(doc: Document | undefined, go: (to: string) => void) {
  useEffect(() => {
    if (!doc) return;
    const onClick = (event: MouseEvent) => {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = (event.target as Element | null)?.closest?.("a[href]");
      if (!link?.matches(FOLLOWS) || link.closest(".editor-chip-wrap, .editor-pointer")) return;
      const to = editTwin(link.getAttribute("href")!, window.location);
      if (!to) return;
      // Ahead of the link's own router: a public link (the photography bar's) would otherwise leave edit mode first.
      event.preventDefault();
      event.stopPropagation();
      go(to);
    };
    doc.addEventListener("click", onClick, true);
    return () => doc.removeEventListener("click", onClick, true);
  }, [doc, go]);
}
