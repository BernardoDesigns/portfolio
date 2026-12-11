"use server";

import { setTimeout as sleep } from "node:timers/promises";
import { cookies } from "next/headers";
import { redirect, RedirectType } from "next/navigation";
import { safeNext } from "./next-path";
import { checkPassword } from "./password";
import {
  SESSION_COOKIE,
  SESSION_SECONDS,
  THROTTLE_COOKIE,
  delayFor,
  issueSession,
  issueThrottle,
  readThrottle,
} from "./tokens";

export type SignInState = { error?: string };

/** The one text for every failed try, so a reply never tells a wrong password from a broken config. */
const WRONG = "That password didn't work.";

const base = { httpOnly: true, secure: true, sameSite: "strict" } as const;

/**
 * Exempt from requireEditor: this is how a session starts. Slowed by the throttle cookie instead. A right password
 * lands on the form's `next`, checked again here since anyone can post any value.
 */
export async function signIn(_previous: SignInState, form: FormData): Promise<SignInState> {
  const jar = await cookies();
  const failures = readThrottle(jar.get(THROTTLE_COOKIE)?.value);
  await sleep(delayFor(failures));

  const password = form.get("password");
  const session = issueSession();
  if (session && typeof password === "string" && (await checkPassword(password))) {
    jar.set(SESSION_COOKIE, session, { ...base, path: "/", maxAge: SESSION_SECONDS });
    jar.delete({ ...base, name: THROTTLE_COOKIE, path: "/edit/sign-in" });
    // Replace: Back from the editor goes to the page before sign-in, not to a sign-in page that bounces forward.
    redirect(safeNext(form.get("next")), RedirectType.replace);
  }

  const throttle = issueThrottle(failures + 1);
  // A day is long enough to outlast any guessing run, short enough that a typo last week costs nothing.
  if (throttle) jar.set(THROTTLE_COOKIE, throttle, { ...base, path: "/edit/sign-in", maxAge: 24 * 60 * 60 });
  return { error: WRONG };
}

/** Exempt from requireEditor: signing out with an expired session should still clear the cookie. */
export async function signOut(): Promise<void> {
  (await cookies()).delete({ ...base, name: SESSION_COOKIE, path: "/" });
  redirect("/edit/sign-in");
}
