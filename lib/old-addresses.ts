import type { NextConfig } from "next";

type Redirect = Awaited<ReturnType<NonNullable<NextConfig["redirects"]>>>[number];

/**
 * Addresses from the old Squarespace site (bellwetherdesigns.io, which Vercel forwards here with the path kept). Résumés
 * and profiles already sent out link to them. next.config.ts answers these before the proxy, locked site or not.
 */

/**
 * Old case studies that have a page here under the same name. They moved for good. Only a study with a page is named:
 * gridspace-sift was, with none, so its old address was sent for good to a 404 (found Jan 1, 2027). It now goes to the
 * work list by the catch-all below, like every old study without a page.
 */
export const MOVED = ["casetext-ai-research", "design-priority-map", "digital-dividend", "humblebundle", "smart-contracts"];

const moved = (source: string, destination: string): Redirect => ({ source, destination, permanent: true });
/** Not permanent, so a browser asks again: the page may get a home of its own here later. */
const forNow = (source: string, destination: string): Redirect => ({ source, destination, permanent: false });

export const oldAddresses: Redirect[] = [
  moved("/projects", "/work"),
  ...MOVED.map((slug) => moved(`/projects/${slug}`, `/work/${slug}`)),
  forNow("/projects/:slug", "/work"),
  forNow("/connect", "/"),
  forNow("/process", "/"),
  forNow("/cart", "/"),
];
