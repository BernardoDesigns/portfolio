"use client";

import { useEffect } from "react";

/**
 * PostHog on the public pages: the same project and settings the old Squarespace site used, so its history carries on.
 * The public layout mounts this, so the editor never loads it. Without a token nothing loads at all: only Production
 * has one, so dev, CI and previews send nothing. The library loads after the page is up, never in its way.
 */

/** This site's own address for PostHog (app/api/pulse), so its traffic is first party and carries no gate cookies. */
export const PULSE = "/api/pulse";

/** A link out of the public site can keep this page's script running, and the editor is never recorded. */
export const inEditor = (pathname: string) => /^\/edit(\/|$)/.test(pathname);

export function SiteAnalytics() {
  useEffect(() => {
    const token = process.env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN;
    if (!token) return;
    void import("posthog-js")
      .then(({ default: posthog }) => {
        if (posthog.__loaded) return;
        posthog.init(token, {
          api_host: PULSE,
          ui_host: "https://us.posthog.com",
          defaults: "2026-05-30",
          person_profiles: "identified_only",
          before_send: (event) => (inEditor(location.pathname) ? null : event),
        });
      })
      // Analytics never break a page: a blocked or failed download means this visit isn't counted.
      .catch(() => {});
  }, []);
  return null;
}
