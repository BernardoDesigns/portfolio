import { useEffect } from "react";

const NO_ZOOM = "maximum-scale=1";

/** An iPhone, or an iPad (which says it is a Mac, with touch). Every browser on them is WebKit and zooms the same way. */
export const isIOS = (nav: Pick<Navigator, "userAgent" | "platform" | "maxTouchPoints">) =>
  /iPad|iPhone|iPod/.test(nav.userAgent) || (nav.platform === "MacIntel" && nav.maxTouchPoints > 1);

/** The viewport's content with the zoom on focus turned off, said once. */
export const withoutFocusZoom = (content: string) =>
  /maximum-scale/.test(content) ? content : [content.trim(), NO_ZOOM].filter(Boolean).join(", ");

/**
 * While the editor is on the page, iOS does not zoom in on a field it thinks is small. It zooms on focus of any field set
 * under 16px (the home sentence is 15px on a phone) and stays zoomed when the keyboard goes, which leaves everything parked
 * on the window's edge, the edit dot first, just off screen until the page is pinched back (Bernardo, Dec 20, 2026). On iOS
 * a maximum scale of 1 stops only that zoom: a pinch still zooms. Elsewhere it would stop the pinch, so it is iOS alone.
 * The page's own viewport is put back when the editor leaves.
 */
export function useNoFocusZoom() {
  useEffect(() => {
    if (!isIOS(navigator)) return;
    const meta = document.querySelector<HTMLMetaElement>('meta[name="viewport"]');
    if (!meta) return;
    const before = meta.content;
    const during = withoutFocusZoom(before);
    if (during === before) return;
    meta.content = during;
    return () => {
      if (meta.content === during) meta.content = before;
    };
  }, []);
}
