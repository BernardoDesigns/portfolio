import { describe, expect, it } from "vitest";
import { checkPassword, hashPassword, testPasswordAllowed, verifyPassword } from "../password";

describe("password hash", () => {
  it("verifies the password it was made from, and nothing else", async () => {
    const stored = await hashPassword("correct horse battery");
    expect(await verifyPassword("correct horse battery", stored)).toBe(true);
    expect(await verifyPassword("correct horse batter", stored)).toBe(false);
    expect(await verifyPassword("", stored)).toBe(false);
  });

  it("salts every hash, and keeps $ out so dotenv can't expand it", async () => {
    const [a, b] = await Promise.all([hashPassword("same"), hashPassword("same")]);
    expect(a).not.toBe(b);
    expect(a).toMatch(/^scrypt:32768:8:1:[\w-]{22}:[\w-]{43}$/);
  });

  it.each(["", "plain", "scrypt:32768:8:1:c2FsdA", "bcrypt:1:2:3:abc:def", "scrypt:x:8:1:c2FsdHNhbHRzYWx0:aGFzaGhhc2hoYXNoaGFzaA"])(
    "rejects a malformed stored value %j",
    async (stored) => {
      expect(await verifyPassword("anything", stored)).toBe(false);
    },
  );
});

describe("checkPassword", () => {
  it("takes the hashed password", async () => {
    const env = { EDIT_PASSWORD_HASH: await hashPassword("the real one") };
    expect(await checkPassword("the real one", env)).toBe(true);
    expect(await checkPassword("the wrong one", env)).toBe(false);
  });

  it("refuses everything when nothing is configured, including an empty password", async () => {
    expect(await checkPassword("", {})).toBe(false);
    expect(await checkPassword("x", {})).toBe(false);
    expect(await checkPassword("", { EDIT_TEST_PASSWORD: "" })).toBe(false);
  });

  it("hashes accented passwords the same however they're composed", async () => {
    const stored = await hashPassword("café au lait 42");
    expect(await verifyPassword("café au lait 42", stored)).toBe(true);
  });

  it.each([
    [undefined, undefined, true],
    [undefined, "development", true],
    ["1", "development", true],
    [undefined, "preview", false],
    [undefined, "production", false],
    ["1", undefined, false],
  ])("test password with VERCEL=%s VERCEL_ENV=%s: accepted %s", async (VERCEL, VERCEL_ENV, accepted) => {
    const env = { EDIT_TEST_PASSWORD: "walker-password", VERCEL, VERCEL_ENV };
    expect(testPasswordAllowed(env)).toBe(accepted);
    expect(await checkPassword("walker-password", env)).toBe(accepted);
    expect(await checkPassword("walker-passwor", env)).toBe(false);
  });
});
