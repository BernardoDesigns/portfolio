"use server";

import { setTimeout as sleep } from "node:timers/promises";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { verifyPassword } from "../auth/password";
import { VISITOR_COOKIE, VISITOR_SECONDS, VISITOR_THROTTLE_COOKIE, delayFor, issueThrottle, issueVisitor, readThrottle } from "../auth/tokens";
import { getLockedStore, isSlug } from "../stores";

// Lax, not Strict: a visitor comes back by the link they were sent, from mail or chat, and should still be let in.
const base = { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax" } as const;

/**
 * The password page's form. Open to anyone: this is how a visitor gets in. Slowed like the editor's sign-in, by its own
 * cookie, so wrong tries here never slow that one. A right password opens every locked study for 12 hours, or until
 * the password changes. Every failure lands back on the page with the same words, whatever went wrong.
 */
export async function openLocked(form: FormData): Promise<void> {
  const slug = form.get("slug");
  // Only ever back to the study asked for, by a checked slug: never to an address a crafted form names.
  const back = typeof slug === "string" && isSlug(slug) ? `/work/${slug}` : "/";
  const jar = await cookies();
  const failures = readThrottle(jar.get(VISITOR_THROTTLE_COOKIE)?.value, process.env, "visitor-throttle");
  await sleep(delayFor(failures));

  const password = form.get("password");
  const settings = await getLockedStore().settings().catch(() => null);
  const token = settings && issueVisitor(settings.version);
  if (token && typeof password === "string" && password && (await verifyPassword(password, settings.hash))) {
    jar.set(VISITOR_COOKIE, token, { ...base, path: "/", maxAge: VISITOR_SECONDS });
    jar.delete({ ...base, name: VISITOR_THROTTLE_COOKIE, path: "/work" });
    redirect(back);
  }

  const throttle = issueThrottle(failures + 1, process.env, "visitor-throttle");
  if (throttle) jar.set(VISITOR_THROTTLE_COOKIE, throttle, { ...base, path: "/work", maxAge: 24 * 60 * 60 });
  redirect(back === "/" ? back : `${back}?wrong`);
}
