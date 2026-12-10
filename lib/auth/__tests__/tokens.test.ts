import { describe, expect, it } from "vitest";
import {
  SESSION_SECONDS,
  delayFor,
  issueSession,
  issueThrottle,
  readThrottle,
  sessionExpiry,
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

describe("throttle", () => {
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
