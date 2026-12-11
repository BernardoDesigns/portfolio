import { describe, expect, it } from "vitest";
import { safeNext, slugOf } from "../../auth/next-path";
import { signInScene } from "../sign-in";

describe("safeNext", () => {
  it.each(["/edit", "/edit/work/casetext-ai-research", "/edit/work/digital-dividend"])("keeps %s", (path) => {
    expect(safeNext(path)).toBe(path);
  });

  it.each([
    undefined,
    "",
    ["/edit/work/x"],
    "/",
    "/work/casetext-ai-research",
    "https://evil.example/edit",
    "//evil.example/edit",
    "/edit//evil.example",
    "/edit/../api/edit/session",
    "/edit/work/x?y=1",
    "/edit\\evil",
    "/editorial",
    "/edit/",
    "/edit/sign-in",
  ])("sends %j to /edit", (raw) => {
    expect(safeNext(raw)).toBe("/edit");
  });

  it("reads the slug of a case study's edit page, and nothing else", () => {
    expect(slugOf("/edit/work/casetext-ai-research")).toBe("casetext-ai-research");
    expect(slugOf("/edit")).toBeUndefined();
    expect(slugOf("/edit/work")).toBeUndefined();
  });
});

describe("signInScene", () => {
  it("draws a public study behind the dialog, and Esc goes back to it", () => {
    const scene = signInScene("/edit/work/casetext-ai-research");
    expect(scene.next).toBe("/edit/work/casetext-ai-research");
    expect(scene.study?.slug).toBe("casetext-ai-research");
    expect(scene.back).toBe("/work/casetext-ai-research");
  });

  // Privacy: the sign-in page is open to anyone, so it must never draw what the public can't already see.
  it.each([
    ["a hidden study", "/edit/work/digital-dividend"],
    ["an unknown or unpublished slug", "/edit/work/never-published"],
    ["the edit home", "/edit"],
    ["no next at all", undefined],
    ["a next outside /edit", "/work/digital-dividend"],
  ])("draws a plain ground for %s, and Esc goes home", (_, raw) => {
    const scene = signInScene(raw);
    expect(scene.study).toBeUndefined();
    expect(scene.back).toBe("/");
  });

  it("still lands a hidden study's editor after sign-in", () => {
    expect(signInScene("/edit/work/digital-dividend").next).toBe("/edit/work/digital-dividend");
  });
});
