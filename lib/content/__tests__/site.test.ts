import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { getSiteSettings, parseSiteSettings } from "../site";

const ROOT = path.resolve(__dirname, "../../..");
const PUBLIC_SLUGS = ["sample-field-notes", "atelier"];

const clip = (over: Record<string, unknown> = {}) => ({
  src: "/samples/reel-stand-in.webm",
  poster: "/samples/reel-stand-in-poster.png",
  alt: "A clip",
  ...over,
});

/** parseSiteSettings's error message, or "" when it parses. */
function problems(raw: unknown): string {
  try {
    parseSiteSettings(raw, { source: "site.json", publicSlugs: PUBLIC_SLUGS });
    return "";
  } catch (error) {
    return (error as Error).message;
  }
}

const settings = (...reel: unknown[]) => ({ schemaVersion: 1, reel });

describe("content/site.json", () => {
  // The live file: it must parse, whatever it holds. What it holds is Bernardo's, so nothing here pins it.
  it("passes, through the loader the site lane calls", () => {
    expect(() => getSiteSettings()).not.toThrow();
  });

  it("points only at files that exist in public/", () => {
    for (const { src, poster } of getSiteSettings().reel) {
      for (const file of [src, poster].filter((p) => p.startsWith("/"))) {
        expect(fs.existsSync(path.join(ROOT, "public", file)), file).toBe(true);
      }
    }
  });

  it("never embeds media", () => {
    expect(fs.readFileSync(path.join(ROOT, "content/site.json"), "utf8")).not.toMatch(/data:[a-z]+\/[a-z0-9.+-]+[;,]|;base64,/i);
  });
});

describe("site settings", () => {
  it("take an empty reel, and clips with or without a study, in order", () => {
    expect(problems(settings())).toBe("");
    const parsed = parseSiteSettings(settings(clip({ studySlug: "atelier" }), clip({ alt: "Second" })), {
      source: "site.json",
      publicSlugs: PUBLIC_SLUGS,
    });
    expect(parsed.reel.map((c) => c.alt)).toEqual(["A clip", "Second"]);
  });

  it("take an order list of slugs, public or not, and refuse anything else in it", () => {
    expect(problems({ ...(settings() as object), order: ["atelier", "a-hidden-draft"] })).toBe("");
    expect(problems({ ...(settings() as object), order: ["Not A Slug"] })).toContain("order[0]");
  });

  it("take https URLs and site paths for src and poster", () => {
    expect(problems(settings(clip({ src: "https://cdn.example.com/a.mp4", poster: "https://cdn.example.com/a.jpg" })))).toBe("");
  });

  it.each([
    ["data:video/mp4;base64,AAAA"],
    ["javascript:alert(1)"],
    ["http://cdn.example.com/a.mp4"],
    ["//evil.example/a.mp4"],
    ["a.mp4"],
    [""],
  ])("refuse %j as src or poster, naming the field", (bad) => {
    expect(problems(settings(clip({ src: bad })))).toBe("site.json reel[0].src must be an https URL or a site path, never embedded data");
    expect(problems(settings(clip({ poster: bad })))).toContain("site.json reel[0].poster must be");
  });

  it("take blank alt text, but need the field", () => {
    expect(problems(settings(clip({ alt: "" })))).toBe("");
    expect(problems(settings({ src: "/a.webm", poster: "/a.png" }))).toContain("site.json reel[0].alt");
  });

  it("link a clip only to a public study", () => {
    for (const slug of ["hidden-study", "no-such-study", "Atelier", ""]) {
      expect(problems(settings(clip({ studySlug: slug })))).toBe("site.json reel[0].studySlug must be the slug of a public case study");
    }
  });

  it("refuse unknown keys, a wrong or missing schemaVersion, and a missing reel", () => {
    expect(problems(settings(clip({ caption: "x" })))).toContain("site.json reel[0]");
    expect(problems({ ...settings(), theme: "dark" })).toContain("site.json (document)");
    expect(problems({ schemaVersion: 2, reel: [] })).toContain("site.json schemaVersion");
    expect(problems({ reel: [] })).toContain("site.json schemaVersion");
    expect(problems({ schemaVersion: 1 })).toContain("site.json reel");
  });
});

describe("content/site.json story lines", () => {
  it("takes one to six short lines, and none at all", () => {
    expect(problems({ ...settings(), lines: ["Understand it", "Ship it"] })).toBe("");
    expect(problems(settings())).toBe("");
  });

  it("names an empty line, a long one, and too many", () => {
    expect(problems({ ...settings(), lines: ["Sketch it", " "] })).toContain("site.json lines[1] must not be empty");
    expect(problems({ ...settings(), lines: ["a".repeat(41)] })).toContain("site.json lines[0] must be 40 characters at most");
    expect(problems({ ...settings(), lines: [] })).toContain("site.json lines");
    expect(problems({ ...settings(), lines: Array(7).fill("Line") })).toContain("site.json lines");
  });
});
