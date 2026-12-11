import { beforeEach, describe, expect, it, vi } from "vitest";

const jar = vi.hoisted(() => {
  const values = new Map<string, string>();
  return {
    values,
    get: (name: string) => (values.has(name) ? { name, value: values.get(name)! } : undefined),
    set: vi.fn((name: string, value: string) => void values.set(name, value)),
    delete: vi.fn((options: { name: string }) => void values.delete(options.name)),
  };
});
const sleep = vi.hoisted(() => vi.fn<(ms: number) => Promise<void>>(async () => {}));

vi.mock("next/headers", () => ({ cookies: async () => jar }));
vi.mock("next/navigation", () => ({
  RedirectType: { push: "push", replace: "replace" },
  redirect: (to: string, type?: string) => {
    throw new Error(`redirect:${to}${type === "replace" ? "" : " (push)"}`);
  },
}));
vi.mock("node:timers/promises", () => ({ setTimeout: sleep }));

const { signIn, signOut } = await import("../actions");
const { SESSION_SECONDS, sessionExpiry } = await import("../tokens");

const form = (password?: string, next?: string) => {
  const data = new FormData();
  if (password !== undefined) data.set("password", password);
  if (next !== undefined) data.set("next", next);
  return data;
};

beforeEach(() => {
  jar.values.clear();
  vi.clearAllMocks();
  vi.unstubAllEnvs();
  vi.stubEnv("VERCEL_ENV", "");
  vi.stubEnv("EDIT_SESSION_SECRET", "s".repeat(40));
  vi.stubEnv("EDIT_TEST_PASSWORD", "let me in please");
  vi.stubEnv("EDIT_PASSWORD_HASH", "");
});

describe("signIn", () => {
  it("sets a 12h httpOnly, Secure, SameSite=Strict session and goes to /edit", async () => {
    await expect(signIn({}, form("let me in please"))).rejects.toThrow("redirect:/edit");
    expect(jar.set).toHaveBeenCalledWith("edit_session", expect.any(String), {
      httpOnly: true,
      secure: true,
      sameSite: "strict",
      path: "/",
      maxAge: SESSION_SECONDS,
    });
    expect(sessionExpiry(jar.values.get("edit_session"))).toBeDefined();
  });

  // The mock appends " (push)" to a push redirect, so these exact messages also prove sign-in replaces its entry.
  it("lands on next when it's under /edit, and on /edit for anything else", async () => {
    await expect(signIn({}, form("let me in please", "/edit/work/digital-dividend"))).rejects.toThrow(/^redirect:\/edit\/work\/digital-dividend$/);
    for (const next of ["https://evil.example", "//evil.example", "/work/x", "/edit/sign-in"]) {
      await expect(signIn({}, form("let me in please", next))).rejects.toThrow(/^redirect:\/edit$/);
    }
  });

  it("gives every wrong try the same text and counts it in a signed cookie", async () => {
    const replies = [];
    for (const password of ["wrong", "", undefined]) replies.push(await signIn({}, form(password)));
    expect(new Set(replies.map((r) => r.error)).size).toBe(1);
    expect(replies[0].error).toBe("That password didn't work.");
    expect(jar.values.has("edit_session")).toBe(false);
    expect(jar.set).toHaveBeenLastCalledWith("edit_throttle", expect.any(String), expect.objectContaining({
      httpOnly: true,
      secure: true,
      sameSite: "strict",
      path: "/edit/sign-in",
    }));
  });

  it("waits longer after each wrong try, and a right one clears the count", async () => {
    for (let i = 0; i < 4; i++) await signIn({}, form("wrong"));
    expect(sleep.mock.calls.map(([ms]) => ms)).toEqual([500, 1500, 2500, 4500]);
    await expect(signIn({}, form("let me in please"))).rejects.toThrow("redirect:/edit");
    expect(sleep).toHaveBeenLastCalledWith(8500);
    expect(jar.values.has("edit_throttle")).toBe(false);
  });

  it("refuses the test password on previews and production, with the same text", async () => {
    for (const where of ["preview", "production"]) {
      vi.stubEnv("VERCEL_ENV", where);
      expect(await signIn({}, form("let me in please"))).toEqual({ error: "That password didn't work." });
    }
  });

  it("refuses the right password when the session secret is missing", async () => {
    vi.stubEnv("EDIT_SESSION_SECRET", "");
    expect(await signIn({}, form("let me in please"))).toEqual({ error: "That password didn't work." });
    expect(jar.set).not.toHaveBeenCalled();
  });
});

describe("signOut", () => {
  it("clears the session and goes to sign-in", async () => {
    jar.values.set("edit_session", "anything");
    await expect(signOut()).rejects.toThrow("redirect:/edit/sign-in");
    expect(jar.delete).toHaveBeenCalledWith(expect.objectContaining({ name: "edit_session", path: "/" }));
    expect(jar.values.has("edit_session")).toBe(false);
  });
});
