import fs from "node:fs";
import path from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * Rule: every Server Action and every /api/edit* route checks the session itself, as its first line. Proxy alone is
 * not enough, since an action is a POST to whatever route uses it, and a matcher change can drop a route silently.
 */
const root = path.resolve(import.meta.dirname, "../../..");
/**
 * The ways in, and the two a visitor uses: the password form for locked studies, and the image route, which serves a
 * locked study's images to a visitor with the password. Each checks who is asking in its own way (lib/lock).
 */
const EXEMPT = new Set(["lib/auth/actions.ts#signIn", "lib/auth/actions.ts#signOut", "lib/lock/actions.ts#openLocked", "app/api/edit/media/[slug]/[name]/route.ts#GET"]);

function files(dir: string): string[] {
  if (!fs.existsSync(path.join(root, dir))) return [];
  return fs
    .readdirSync(path.join(root, dir), { recursive: true, encoding: "utf8" })
    .filter((f) => /\.tsx?$/.test(f) && !f.includes("__tests__") && !f.includes("node_modules"))
    .map((f) => path.join(dir, f));
}

const sources = [...files("app"), ...files("lib"), ...files("components")];
const read = (f: string) => fs.readFileSync(path.join(root, f), "utf8");
const fileLevel = /^\s*(\/\/.*\n|\/\*[\s\S]*?\*\/\s*)*["']use server["']/;
const actionFiles = sources.filter((f) => fileLevel.test(read(f)));
const routeFiles = files("app/api").filter((f) => /^app\/api\/edit[^/]*\/(.*\/)?route\.tsx?$/.test(f));

/** Shapes the scan below can't see into: arrow exports, re-export lists, default exports. */
const HIDDEN_EXPORT = /export\s+(default\b|\{|(const|let|var)\s+(?!(dynamic|revalidate|runtime|maxDuration|preferredRegion)\b))/;

function unchecked(file: string, check: RegExp): string[] {
  const source = read(file);
  const misses: string[] = [];
  if (HIDDEN_EXPORT.test(source)) misses.push(`${file}: export handlers as named async function declarations`);
  for (const match of source.matchAll(/export\s+async\s+function\s+(\w+)\s*\([^)]*\)[^{]*\{/g)) {
    const body = source.slice(match.index + match[0].length).replace(/^(\s|\/\/.*\n)*/, "");
    if (!EXEMPT.has(`${file}#${match[1]}`) && !check.test(body)) misses.push(`${file}#${match[1]}`);
  }
  return misses;
}

describe("every action and edit route re-checks the session", () => {
  it("finds the files it guards", () => {
    expect(actionFiles).toContain("lib/auth/actions.ts");
    expect(routeFiles).toContain("app/api/edit/session/route.ts");
  });

  it("Server Actions start with await requireEditor()", () => {
    expect(actionFiles.flatMap((f) => unchecked(f, /^await requireEditor\(\);/))).toEqual([]);
  });

  it("/api/edit* handlers start with editorResponse()", () => {
    expect(routeFiles.flatMap((f) => unchecked(f, /^const (\w+) = await editorResponse\(\);\s*if \(\1\) return \1;/))).toEqual([]);
  });

  it("no inline \"use server\" actions, which this scan can't check: put them in a \"use server\" file", () => {
    const inline = sources.filter((f) => !fileLevel.test(read(f)) && /["']use server["']/.test(read(f)));
    expect(inline).toEqual([]);
  });

  it("catches the shapes it can't scan", () => {
    for (const shape of ["export const POST = async () => {}", "export { save };", "export default save"]) {
      expect(HIDDEN_EXPORT.test(shape)).toBe(true);
    }
    expect(HIDDEN_EXPORT.test("export const dynamic = 'force-dynamic'")).toBe(false);
  });
});

const cookie = vi.hoisted(() => ({ value: undefined as string | undefined }));
vi.mock("next/cache", () => ({ io: async () => {} }));
vi.mock("next/headers", () => ({
  cookies: async () => ({ get: () => (cookie.value ? { value: cookie.value } : undefined) }),
}));
const { requireEditor, editorResponse } = await import("../gate");
const { issueSession } = await import("../tokens");

describe("the checks themselves", () => {
  beforeEach(() => vi.stubEnv("EDIT_SESSION_SECRET", "k".repeat(32)));

  it("refuse without a valid session", async () => {
    for (const value of [undefined, "1999999999.forged"]) {
      cookie.value = value;
      await expect(requireEditor()).rejects.toThrow("Unauthorized");
      expect((await editorResponse())?.status).toBe(401);
    }
  });

  it("pass with one", async () => {
    cookie.value = issueSession();
    await expect(requireEditor()).resolves.toBeUndefined();
    expect(await editorResponse()).toBeNull();
  });
});
