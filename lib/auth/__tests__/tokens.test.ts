import { describe, expect, it } from "vitest";
import {
  SESSION_SECONDS,
  VISITOR_SECONDS,
  delayFor,
  issueSession,
  issueThrottle,
  issueVisitor,
  readThrottle,
  sessionExpiry,
  visitorVersion,
} from "../tokens";

const env = { EDIT_SESSION_SECRET: "a".repeat(32) };
const other = { EDIT_SESSION_SECRET: "b".repeat(32) };
const now = Date.UTC(2026, 11, 10, 12);

describe("session token", () => {
  const token = issueSession(now, env)!;

  it("lasts 12 hours", () => {
    expect(sessionExpiry(token, now, env)).toBe(now / 1000 + SESSION_SECONDS);
    expect(sessionExpiry(token, now + SESSION_SECONDS * 1000 - 1, env)).toBeDefined();
    expect(sessionExpiry(token, now + SESSION_SECONDS * 1000, env)).toBeUndefined();
  });

  it("rejects a changed expiry, a changed signature, another secret and junk", () => {
    const [expires, sig] = token.split(".");
    expect(sessionExpiry(`${Number(expires) + 3600}.${sig}`, now, env)).toBeUndefined();
    expect(sessionExpiry(`${expires}.${sig.slice(0, -1)}A`, now, env)).toBeUndefined();
    expect(sessionExpiry(token, now, other)).toBeUndefined();
    for (const junk of [undefined, "", ".", "x", `.${sig}`, `${expires}.`]) {
      expect(sessionExpiry(junk, now, env)).toBeUndefined();
    }
  });

  it("can't be stood in for by a throttle token, or the other way round", () => {
    const throttle = issueThrottle(Math.floor(now / 1000) + 99999, env);
    expect(sessionExpiry(throttle, now, env)).toBeUndefined();
    expect(readThrottle(token, env)).toBe(0);
  });

  it("fails closed without a long enough secret", () => {
    expect(issueSession(now, {})).toBeUndefined();
    expect(issueSession(now, { EDIT_SESSION_SECRET: "short" })).toBeUndefined();
    expect(sessionExpiry(token, now, { EDIT_SESSION_SECRET: "short" })).toBeUndefined();
  });
});

describe("visitor token (locked case studies)", () => {
  const VERSION = "6c1d0c1e-8c57-4a57-9d0b-3f6a4c0f2b11";
  const token = issueVisitor(VERSION, now, env)!;

  it("carries the password's version, and lasts 12 hours", () => {
    expect(VISITOR_SECONDS).toBe(12 * 60 * 60);
    expect(visitorVersion(token, now, env)).toBe(VERSION);
    expect(visitorVersion(token, now + VISITOR_SECONDS * 1000 - 1, env)).toBe(VERSION);
    expect(visitorVersion(token, now + VISITOR_SECONDS * 1000, env)).toBeUndefined();
  });

  it("rejects a changed version, a changed expiry, a changed signature, another secret and junk", () => {
    const sig = token.slice(token.lastIndexOf(".") + 1);
    const expires = now / 1000 + VISITOR_SECONDS;
    expect(visitorVersion(`other-version.${expires}.${sig}`, now, env)).toBeUndefined();
    expect(visitorVersion(`${VERSION}.${expires + 3600}.${sig}`, now, env)).toBeUndefined();
    expect(visitorVersion(`${token.slice(0, -1)}A`, now, env)).toBeUndefined();
    expect(visitorVersion(token, now, other)).toBeUndefined();
    for (const junk of [undefined, "", ".", "x", `.${sig}`, `${VERSION}.`]) {
      expect(visitorVersion(junk, now, env)).toBeUndefined();
    }
  });

  it("is never an editor session, and no session or throttle token is ever a visitor's", () => {
    expect(sessionExpiry(token, now, env)).toBeUndefined();
    // Even a version made to look like a session's value: the purpose is signed with it.
    expect(sessionExpiry(issueVisitor("9999999999", now, env), now, env)).toBeUndefined();
    expect(visitorVersion(issueSession(now, env), now, env)).toBeUndefined();
    expect(visitorVersion(issueThrottle(3, env), now, env)).toBeUndefined();
    expect(readThrottle(token, env)).toBe(0);
  });

  it("fails closed without a long enough secret", () => {
    expect(issueVisitor(VERSION, now, {})).toBeUndefined();
    expect(visitorVersion(token, now, { EDIT_SESSION_SECRET: "short" })).toBeUndefined();
  });
});

describe("throttle", () => {
  it("keeps the visitor form's wrong tries apart from the editor's sign-in, so neither slows the other", () => {
    const visitor = issueThrottle(9, env, "visitor-throttle");
    expect(readThrottle(visitor, env, "visitor-throttle")).toBe(9);
    expect(readThrottle(visitor, env)).toBe(0);
    expect(readThrottle(issueThrottle(9, env), env, "visitor-throttle")).toBe(0);
  });

  it("round-trips the count of wrong tries", () => {
    expect(readThrottle(issueThrottle(3, env), env)).toBe(3);
  });

  it("reads missing, forged or negative counts as none", () => {
    expect(readThrottle(undefined, env)).toBe(0);
    expect(readThrottle(issueThrottle(3, other), env)).toBe(0);
    expect(readThrottle(issueThrottle(-2, env), env)).toBe(0);
  });

  it("waits a fixed 500ms, plus 1s, 2s, 4s… per wrong try, capped at 30s", () => {
    expect([0, 1, 2, 3, 4, 5, 6, 7, 100].map(delayFor)).toEqual([
      500, 1500, 2500, 4500, 8500, 16500, 30500, 30500, 30500,
    ]);
  });
});
