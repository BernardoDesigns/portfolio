import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { themeScript } from "../../app/theme-script";

const root = path.resolve(__dirname, "../..");
const read = (file: string) => readFileSync(path.join(root, file), "utf8");
const css = read("app/globals.css");
const squash = (value: string) => value.replace(/\s+/g, " ").trim();

function filesUnder(dir: string): string[] {
  return readdirSync(path.join(root, dir)).flatMap((name) => {
    const rel = path.join(dir, name);
    return statSync(path.join(root, rel)).isDirectory() ? filesUnder(rel) : [rel];
  });
}

const NAMED =
  "red blue green yellow orange purple pink brown black white gray grey cyan magenta lime teal navy maroon olive silver aqua fuchsia gold indigo violet tan salmon coral crimson khaki ivory beige azure lavender plum orchid turquoise";
const named = new RegExp(`(?:^|[\\s:'"\`(])(?:${NAMED.split(" ").join("|")})(?=$|[\\s;,'"\`)])`, "i");
const colorFn = /\b(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch|color)\(/i;
const hex = /(?<![%&\w])#[0-9a-f]{3,8}\b/i;

describe("tokens and theme", () => {
  it("defines the two colors in @theme and no other color value", () => {
    expect(css).toMatch(/@theme\s*{[^}]*--color-poured:\s*#d8d7d1;[^}]*--color-ink:\s*#111110;/i);
    expect(new Set(css.match(/#[0-9a-f]{6}\b/gi)?.map((h) => h.toLowerCase()))).toEqual(
      new Set(["#d8d7d1", "#111110"]),
    );
  });

  it("flags no literal color in a stylesheet or component outside the two tokens", () => {
    const dirs = readdirSync(root).filter(
      (d) => !/^(node_modules|\.next|\.git|\.atelier|storybook-static)$/.test(d) && statSync(path.join(root, d)).isDirectory(),
    );
    const files = [
      ...["app", "components", ".storybook", "stories"].flatMap(filesUnder),
      ...dirs.flatMap(filesUnder).filter((file) => /\.stories\.[a-z]+$/.test(file)),
    ].filter((file, i, all) => /\.(css|tsx?)$/.test(file) && all.indexOf(file) === i);
    const found: string[] = [];
    for (const file of files) {
      // Visible label text between tags (a swatch caption) is not styling.
      const source = file.endsWith(".css") ? read(file) : read(file).replace(/>([^<>{}]*)</g, "><");
      const lines = source.replace(/\/\*[\s\S]*?\*\//g, "").split("\n");
      lines.forEach((line, i) => {
        if (/^\s*--color-(poured|ink):/.test(line) && file === "app/globals.css") return;
        const code = line.replace(/\/\/.*$/, "").replace(/color-mix\([^)]*\)/g, "");
        const isColorLine = /(color|background|border|outline|fill|stroke|shadow|bg-|text-|--)/i.test(code);
        if (hex.test(code) || colorFn.test(code) || (isColorLine && named.test(code.replace(/var\([^)]*\)/g, "")))) {
          found.push(`${file}:${i + 1}: ${line.trim()}`);
        }
      });
    }
    expect(found).toEqual([]);
  });

  it("follows the OS only with no data-theme, and obeys either override", () => {
    expect(css).toMatch(/@media \(prefers-color-scheme: dark\)\s*{\s*:root:not\(\[data-theme\]\)\s*{[^}]*--ground: var\(--color-ink\)/);
    expect(css).toMatch(/\[data-theme="dark"\]\s*{[^}]*--ground: var\(--color-ink\);[^}]*--fg: var\(--color-poured\)/);
    expect(css).toMatch(/\[data-theme="light"\]\s*{[^}]*--ground: var\(--color-poured\);[^}]*--fg: var\(--color-ink\)/);
  });

  it("sets data-theme from the saved choice, only light or dark, silent when blocked", () => {
    const run = (stored: () => string | null) => {
      const root = { attrs: {} as Record<string, string>, setAttribute(k: string, v: string) { this.attrs[k] = v; } };
      new Function("document", "localStorage", themeScript)(
        { documentElement: root },
        { getItem: (key: string) => (key === "theme" ? stored() : null) },
      );
      return root.attrs;
    };
    expect(run(() => "dark")).toEqual({ "data-theme": "dark" });
    expect(run(() => "light")).toEqual({ "data-theme": "light" });
    expect(run(() => "sepia")).toEqual({});
    expect(run(() => null)).toEqual({});
    expect(() => run(() => { throw new Error("blocked"); })).not.toThrow();
    const layout = read("app/layout.tsx");
    expect(layout.indexOf("<head>")).toBeGreaterThan(-1);
    expect(layout.lastIndexOf("themeScript")).toBeGreaterThan(layout.indexOf("<head>"));
  });

  it("has the seam, rule, motion and type tokens", () => {
    expect(css).toMatch(/--seam-count: 12;/);
    expect(css).toMatch(/--color-seam: color-mix\(in srgb, var\(--fg\) 9%, transparent\)/);
    expect(css).toMatch(/--rule-slab: 6px;[\s\S]*--rule-outline: 2px;[\s\S]*--rule-divider: 1px;/);
    expect(css).toMatch(/--type-mast-vw: 13\.5vw;[\s\S]*--type-mast-min: 64px;[\s\S]*--type-mast-max: 230px;/);
    expect(css).toMatch(/--type-heading-min: 36px;/);
    expect(css).toMatch(/--leading-mast: 0\.82;[\s\S]*--leading-statement: 0\.9;[\s\S]*--leading-row: 1;/);
    expect(css).toMatch(/--type-sentence-min: 22px;[\s\S]*--type-sentence-max: 32px;/);
    expect(css).toMatch(/--type-body-min: 16px;[\s\S]*--type-body-max: 22px;/);
    expect(css).toMatch(/--type-mono-min: 12px;[\s\S]*--type-mono-max: 16px;/);
    expect(css).toMatch(/\.seam\s*{[^}]*calc\(100% \/ var\(--seam-count\)\) 100%/);
  });

  it("gives every interactive element a 2px Ink focus outline from one rule", () => {
    const rules = css.match(/:focus-visible\s*{[^}]*}/g) ?? [];
    expect(rules).toHaveLength(1);
    expect(rules[0]).toMatch(/outline: var\(--rule-outline\) solid var\(--fg\)/);
  });
});

describe("atelier.motion.json", () => {
  it("holds the one duration and the one curve of the stylesheet", () => {
    const motion = JSON.parse(read("atelier.motion.json"));
    const duration = css.match(/--duration-pour:\s*(\d+)ms;/)?.[1];
    const ease = css.match(/--ease-pour:\s*([^;]+);/)?.[1];
    expect(motion.durations).toHaveLength(1);
    expect(motion.easings).toHaveLength(1);
    expect(motion.durations[0]).toBe(Number(duration));
    expect(squash(motion.easings[0])).toBe(squash(ease ?? ""));
  });
});

describe("type", () => {
  it("loads only the allowed font files, no italic", () => {
    const fonts = read("app/fonts.ts");
    expect(fonts).toMatch(/Anton\(\{\s*weight: "400"/);
    expect(fonts).toMatch(/Archivo\(\{\s*weight: \["400", "600"\]/);
    expect(fonts).toMatch(/JetBrains_Mono\(\{\s*weight: \["400", "700"\]/);
    expect(fonts).not.toMatch(/italic/);
    expect(fonts).not.toMatch(/axes/);
    expect(fonts.match(/style: "normal"/g)).toHaveLength(3);
  });
});

describe("grain", () => {
  const grain = css.match(/\.grain\s*{[^}]*}/)?.[0] ?? "";
  it("is one fixed viewport layer under the type that takes no pointer events", () => {
    expect(grain).toMatch(/position: fixed;/);
    expect(grain).toMatch(/inset: 0;/);
    expect(grain).toMatch(/z-index: -1;/);
    expect(grain).toMatch(/pointer-events: none;/);
  });

  it("masks a layer filled from the foreground token with a 320px noise tile", () => {
    expect(grain).toMatch(/background-color: var\(--fg\);/);
    expect(grain).toMatch(/mask-image: url\("data:image\/svg\+xml,[^"]*feTurbulence type='fractalNoise'/);
    expect(grain).toMatch(/mask-size: var\(--grain-tile-size\) var\(--grain-tile-size\)/);
    expect(css).toMatch(/--grain-tile-size: 320px;/);
  });

  it("multiplies at 14 percent in light and screens at 10 percent in dark", () => {
    expect(css).toMatch(/--grain-light-opacity: 0\.14;/);
    expect(css).toMatch(/--grain-dark-opacity: 0\.1;/);
    expect(css).toMatch(/--grain-blend: multiply;/);
    expect(css).toMatch(/--grain-blend: screen;/);
  });

  it("is not hidden by any box that paints the ground itself", () => {
    const files = ["app", "components", "stories"].flatMap(filesUnder).filter((f) => /\.(css|tsx?)$/.test(f));
    const painters = files.filter((f) => /\bbg-ground\b|background(-color)?:\s*var\(--ground\)/.test(read(f)));
    expect(painters).toEqual(["app/globals.css"]);
    expect(css.match(/background(-color)?:\s*var\(--ground\)/g)).toHaveLength(1);
  });

  it("is mounted by the (site) layout and by nothing outside it", () => {
    expect(read("app/(site)/layout.tsx")).toMatch(/<Grain \/>/);
    expect(read("app/layout.tsx")).not.toMatch(/Grain/);
    expect(existsSync(path.join(root, "app/page.tsx"))).toBe(false);
    expect(existsSync(path.join(root, "app/(site)/page.tsx"))).toBe(true);
  });
});

describe("storybook", () => {
  const cssImport = (file: string) => {
    const spec = read(file).match(/import "([^"]*globals\.css)"/)?.[1] ?? "";
    return path.resolve(path.dirname(path.join(root, file)), spec);
  };

  it("imports the same token stylesheet as the site layout", () => {
    expect(cssImport(".storybook/preview.tsx")).toBe(cssImport("app/layout.tsx"));
  });

  it("has the two scripts and the two toolbar globals with their defaults", () => {
    const pkg = JSON.parse(read("package.json"));
    expect(pkg.scripts.storybook).toMatch(/^storybook dev/);
    expect(pkg.scripts["build-storybook"]).toBe("storybook build");
    const preview = read(".storybook/preview.tsx");
    expect(preview).toMatch(/initialGlobals: \{ theme: "light", grain: "on" \}/);
    expect(preview).toMatch(/value: "dark"/);
    expect(preview).toMatch(/value: "off"/);
    expect(read(".storybook/main.ts")).toMatch(/@storybook\/nextjs-vite/);
  });
});
