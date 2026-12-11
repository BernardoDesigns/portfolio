import type { Device, SaveStatus } from "../../components/editor/FloatingBar";
import type { Status } from "./autosave";
import type { BuildLine } from "./build-poll";

/** What the bar knows about publishing: nothing yet, one on its way, or one that went through and is building. */
export type PublishPhase = "none" | "publishing" | "published";

/**
 * The bar's one word for where the page stands. Live only when nothing is drafted and the site shows it: opened from
 * the published page, or a publish this tab made whose build the poll saw go live.
 */
export function saveStatus(status: Status, drafted: boolean, phase: PublishPhase, build: BuildLine): SaveStatus {
  if (status.kind === "saving" || status.kind === "dirty") return "saving";
  if (status.kind === "error" || status.kind === "conflict") return "error";
  if (drafted) return status.kind === "saved" ? "saved" : "unpublished";
  if (phase === "published") return build === "live" ? "live" : "unpublished";
  return "live";
}

/** Phone and tablet are the breakpoints the site is drawn at; desktop fills the window. */
export const VIEWPORTS: Record<Device, number | "100%"> = { phone: 375, tablet: 768, desktop: "100%" };

export function deviceOf(width: number | "100%"): Device {
  return width === VIEWPORTS.phone ? "phone" : width === VIEWPORTS.tablet ? "tablet" : "desktop";
}
