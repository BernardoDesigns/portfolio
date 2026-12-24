import { createHmac, timingSafeEqual } from "node:crypto";

export const SESSION_COOKIE = "edit_session";
export const THROTTLE_COOKIE = "edit_throttle";
export const SESSION_SECONDS = 12 * 60 * 60;
/** A visitor who gave the password for locked case studies, and that form's own count of wrong tries. */
export const VISITOR_COOKIE = "study_visitor";
export const VISITOR_THROTTLE_COOKIE = "study_throttle";
export const VISITOR_SECONDS = 12 * 60 * 60;
export const MIN_DELAY_MS = 500;
const MAX_STEP_MS = 30_000;

type Env = Record<string, string | undefined>;
let warned = false;

/** The HMAC key, or undefined when it's missing or too short: then nothing verifies and nothing is issued. */
function secret(env: Env): string | undefined {
  const value = env.EDIT_SESSION_SECRET;
  if (value && value.length >= 32) return value;
  if (!warned) console.error("Edit gate closed: EDIT_SESSION_SECRET is missing or shorter than 32 characters.");
  warned = true;
}

/** The purpose is signed with the value, so a throttle token can never pass as a session. */
const sign = (key: string, purpose: string, value: string) =>
  createHmac("sha256", key).update(`${purpose}|${value}`).digest("base64url");

function issue(purpose: string, value: string, env: Env): string | undefined {
  const key = secret(env);
  return key && `${value}.${sign(key, purpose, value)}`;
}

function open(purpose: string, token: string | undefined, env: Env): string | undefined {
  const key = secret(env);
  const dot = token?.lastIndexOf(".") ?? -1;
  if (!key || !token || dot < 1) return;
  const value = token.slice(0, dot);
  const given = Buffer.from(token.slice(dot + 1));
  const expected = Buffer.from(sign(key, purpose, value));
  if (given.length === expected.length && timingSafeEqual(given, expected)) return value;
}

/** A session token: its expiry (unix seconds), signed. */
export function issueSession(now = Date.now(), env: Env = process.env): string | undefined {
  return issue("session", String(Math.floor(now / 1000) + SESSION_SECONDS), env);
}

/** The session's expiry in unix seconds, or undefined when the token is missing, forged or expired. */
export function sessionExpiry(token: string | undefined, now = Date.now(), env: Env = process.env): number | undefined {
  const expires = Number(open("session", token, env));
  if (Number.isInteger(expires) && expires * 1000 > now) return expires;
}

/**
 * A visitor token: the password's version and the token's expiry (unix seconds), signed under its own purpose, so it
 * never passes as an editor session and a session never passes as one.
 */
export function issueVisitor(version: string, now = Date.now(), env: Env = process.env): string | undefined {
  return issue("visitor", `${version}.${Math.floor(now / 1000) + VISITOR_SECONDS}`, env);
}

/** The password version the visitor's token was issued for, or undefined when it is missing, forged or expired. */
export function visitorVersion(token: string | undefined, now = Date.now(), env: Env = process.env): string | undefined {
  const value = open("visitor", token, env);
  const dot = value?.lastIndexOf(".") ?? -1;
  if (!value || dot < 1) return;
  const expires = Number(value.slice(dot + 1));
  if (Number.isInteger(expires) && expires * 1000 > now) return value.slice(0, dot);
}

/** purpose: whose tries these are. The visitor's form counts its own, so wrong tries there never slow the editor's sign-in. */
export function issueThrottle(failures: number, env: Env = process.env, purpose: "throttle" | "visitor-throttle" = "throttle"): string | undefined {
  return issue(purpose, String(failures), env);
}

/** Wrong tries so far. A missing or forged cookie reads as none: dropping it is always possible anyway. */
export function readThrottle(token: string | undefined, env: Env = process.env, purpose: "throttle" | "visitor-throttle" = "throttle"): number {
  const failures = Number(open(purpose, token, env));
  return Number.isInteger(failures) && failures > 0 ? failures : 0;
}

/** The fixed floor, plus 1s, 2s, 4s… for the wrong tries before this one, capped at 30s. */
export function delayFor(failures: number): number {
  const step = failures > 0 ? Math.min(1000 * 2 ** Math.min(failures - 1, 15), MAX_STEP_MS) : 0;
  return MIN_DELAY_MS + step;
}
