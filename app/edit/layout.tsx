import type { Metadata, Viewport } from "next";

export const metadata: Metadata = { title: "Edit", robots: { index: false, follow: false } };

/**
 * No zoom on focus: iOS zooms the page in when a field under 16px takes the caret, and stays zoomed after the keyboard
 * goes, which leaves the bar under the screen's edge (Bernardo, Dec 20, 2026). maximum-scale=1 stops that zoom; iOS still
 * lets a pinch zoom the page. Edit pages only: the public site keeps the browser's defaults.
 */
export const viewport: Viewport = { maximumScale: 1 };

export default function EditLayout({ children }: LayoutProps<"/edit">) {
  return children;
}
