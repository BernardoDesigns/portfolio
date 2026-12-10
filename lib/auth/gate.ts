import { io } from "next/cache";
import { cookies } from "next/headers";
import { SESSION_COOKIE, sessionExpiry } from "./tokens";

/** The signed-in session's expiry (unix seconds), or undefined. */
export async function editorSession(): Promise<number | undefined> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  await io(); // the expiry check reads the clock, which Cache Components wants kept out of prerenders
  return sessionExpiry(token);
}

/**
 * The first line of every Server Action that edits anything. Proxy already gates `/edit`, but an action is a POST
 * anyone can send to any route, so each one checks for itself.
 */
export async function requireEditor(): Promise<void> {
  if (!(await editorSession())) throw new Error("Unauthorized");
}

/** For `/api/edit*` route handlers: a 401 to return when signed out, or null to carry on. */
export async function editorResponse(): Promise<Response | null> {
  return (await editorSession()) ? null : Response.json({ error: "Unauthorized" }, { status: 401 });
}
