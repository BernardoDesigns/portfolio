"use server";

import { requireEditor } from "../auth/gate";
import { hashPassword } from "../auth/password";
import { getLockedStore } from "../stores";

export type LockPasswordResult = { ok: true } | { ok: false; error: string };

/**
 * Sets, or changes, the one password that opens every locked case study. Only its scrypt hash is stored, in the
 * private store; the password itself is never logged, kept or sent back. A change signs out every visitor: their
 * cookies carry the old password's version.
 */
export async function setLockPassword(password: unknown): Promise<LockPasswordResult> {
  await requireEditor();
  if (typeof password !== "string" || password.length < 8) return { ok: false, error: "Use at least 8 characters." };
  if (password.length > 200) return { ok: false, error: "Use 200 characters at most." };
  try {
    await getLockedStore().setPassword(await hashPassword(password));
    return { ok: true };
  } catch (error) {
    // The store's own words (no password in them).
    return { ok: false, error: `Couldn't save the password: ${error instanceof Error ? error.message : String(error)}` };
  }
}

/** Whether a password for locked case studies is set. Yes or no, and nothing else about it. */
export async function lockPasswordSet(): Promise<boolean> {
  await requireEditor();
  return (await getLockedStore().settings()) !== null;
}
