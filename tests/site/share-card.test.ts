import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import sharp from "sharp";
import { describe, expect, it } from "vitest";

// The share card (Bernardo, Dec 30, 2026): one picture for every platform, on every page. docs/specs/share-card.md.
const root = path.resolve(__dirname, "../..");
const read = (file: string) => readFileSync(path.join(root, file), "utf8");
const layout = read("app/layout.tsx");

/** Every file under a folder, as paths from the repo's root. */
function under(folder: string): string[] {
  return readdirSync(path.join(root, folder), { withFileTypes: true }).flatMap((entry) => {
    const file = `${folder}/${entry.name}`;
    return entry.isDirectory() ? under(file) : [file];
  });
}

describe("the share card", () => {
  it("is a JPEG of 1200 by 630, light enough for the apps that drop a heavy preview picture", async () => {
    const file = path.join(root, "app/opengraph-image.jpg");
    const { format, width, height } = await sharp(file).metadata();
    expect([format, width, height]).toEqual(["jpeg", 1200, 630]);
    // LinkedIn and X allow 5 MB. Kept under 300 KB, for the apps said to drop a picture a few hundred KB heavy.
    expect(statSync(file).size).toBeLessThan(300 * 1024);
  });

  it("says in words what the picture shows", () => {
    expect(read("app/opengraph-image.alt.txt").trim()).toMatch(/^Bernardo Garcia\b.{20,}\.$/);
  });

  it("gives the picture a whole address on his own domain, and X the large card", () => {
    expect(layout).toContain('metadataBase: new URL("https://bernardodesigns.com")');
    expect(layout).toMatch(/twitter: \{ card: "summary_large_image" \}/);
    expect(layout).toMatch(/openGraph: \{ type: "website", siteName: "Bernardo Garcia", title: "Bernardo Garcia", description: DESCRIPTION \}/);
    // The picture is the file beside the layout: an `images` list here would take its place.
    expect(layout).not.toMatch(/\bimages\s*:/);
    expect(layout).not.toContain("Portfolio, in progress.");
  });

  it("is the only card: no page or layout below sets one of its own, which would drop the picture's words", () => {
    const own = under("app").filter((file) => /\.(ts|tsx)$/.test(file) && file !== "app/layout.tsx");
    const setting = own.filter((file) => /\b(openGraph|twitter)\s*:/.test(read(file)));
    expect(setting).toEqual([]);
    expect(under("app").filter((file) => /(opengraph|twitter)-image/.test(file)).sort()).toEqual(["app/opengraph-image.alt.txt", "app/opengraph-image.jpg"]);
  });

  it("is let through by the proxy while the whole site is locked, as every .jpg is", () => {
    const matcher = read("proxy.ts").match(/matcher: \[(.*)\]/)![1];
    const pages = new RegExp(`^${JSON.parse(`[${matcher}]`).at(-1)}$`);
    expect(pages.test("/opengraph-image.jpg")).toBe(false);
    expect(pages.test("/work")).toBe(true);
  });

  it("is drawn from the site's own files and colors, with the slab as wide as the name", () => {
    const card = read("tools/share-card/card.html");
    for (const file of ["../../app/fonts/Anton-Latin.woff2", "../../app/icon.png", "../../public/fingerprint-mark.webp"]) expect(card).toContain(file);
    const css = read("app/globals.css");
    const style = card.slice(card.indexOf("<style>"), card.indexOf("</style>"));
    const hexes = [...new Set(style.replace(/url\("data:[^"]*"\)/g, "").match(/#[0-9a-f]{6}\b/gi))];
    // The site's two colors, and the charcoal of the logo's disc for the name and the slab (his pick).
    expect(hexes).toEqual(["#d8d7d1", "#111110", "#373737"]);
    for (const hex of hexes.slice(0, 2)) expect(css).toContain(hex);
    expect(style).toMatch(/\.slab \{[^}]*background: var\(--mark\)/);
    expect(style).toMatch(/\.name \{[^}]*color: var\(--mark\)/);
    expect(style).toMatch(/\.print \{[^}]*background: var\(--fg\)/);
    // The grain is the site's own tile.
    const tile = /mask-image: url\("(data:image\/svg\+xml,[^"]*)"\)/;
    expect(card.match(tile)![1]).toBe(css.match(tile)![1]);
    // No words on it but his name.
    expect(card.slice(card.indexOf("</style>")).replace(/<[^>]*>/g, " ").trim().split(/\s+/)).toEqual(["Bernardo", "Garcia"]);
    expect(read("tools/share-card/render.mjs")).toContain("drawn.name !== drawn.slab");
    // And it refuses a print that is not in the middle of its room (Bernardo, Dec 30, 2026).
    expect(read("tools/share-card/render.mjs")).toContain("Math.abs(ink.fromName - ink.fromEdge) > 1");
  });
});
