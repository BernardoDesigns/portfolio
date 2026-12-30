import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { themeScript } from "../../app/theme-script";
import { NAMED_COLORS, findLiteralColors } from "./literal-colors";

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


describe("tokens and theme", () => {
  it("defines the two colors and Marking pink in @theme and no other color value", () => {
    expect(css).toMatch(/@theme\s*{[^}]*--color-poured:\s*#d8d7d1;[^}]*--color-ink:\s*#111110;/i);
    expect(new Set(css.match(/#[0-9a-f]{6}\b/gi)?.map((h) => h.toLowerCase()))).toEqual(
      new Set(["#d8d7d1", "#111110", "#ff2e88"]),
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
    const found = files.flatMap((file) =>
      findLiteralColors(read(file), file.endsWith(".css"), file === "app/globals.css" ? /^\s*--color-(poured|ink|signal):/ : undefined).map(
        (hit) => `${file}:${hit}`,
      ),
    );
    expect(found).toEqual([]);
  });

  it("the color scan fails on literal colors and passes a hex in caption text", () => {
    const hits = (src: string) => findLiteralColors(src, false).length;
    expect(hits(`<p className="bg-white">x</p>`)).toBe(1);
    expect(hits(`<p className="text-black">x</p>`)).toBe(1);
    expect(hits(`<p className="border-red-500">x</p>`)).toBe(1);
    expect(hits(`<p className="bg-[red]">x</p>`)).toBe(1);
    expect(hits(`<p className="bg-[#fff]">x</p>`)).toBe(1);
    expect(hits(`<p style={{ color: "red" }}>x</p>`)).toBe(1);
    expect(hits(`<svg fill="rgb(1,2,3)" />`)).toBe(1);
    expect(hits(`<p className="bg-ground text-fg bg-transparent border-current">x</p>`)).toBe(0);
    expect(hits(`<p className="text-fg">Poured grey #D8D7D1</p>`)).toBe(0);
    expect(hits(`const a: Array<string> = []; const fill = "red"; const b = 1 < 2;`)).toBe(1);
    expect(findLiteralColors(`a { border: 1px solid red; }`, true)).toHaveLength(1);
    expect(findLiteralColors(`a { color: color-mix(in srgb, var(--fg) 9%, transparent); }`, true)).toHaveLength(0);
  });

  it("builds no color beyond the two tokens, so default palette utilities do not compile", async () => {
    const { compile } = await import("@tailwindcss/node");
    const compiler = await compile(css, { base: path.join(root, "app"), onDependency: () => {} });
    const built = compiler.build(["bg-white", "text-black", "border-red-500", "bg-[red]", "bg-ground", "text-fg", "bg-poured", "bg-ink"]);
    expect(built).toMatch(/\.bg-ground/);
    expect(built).toMatch(/\.bg-ink/);
    expect(built).not.toMatch(/\.bg-white|\.text-black|\.border-red-500|--color-red|--color-white|--color-black/);
    expect(new Set(built.match(/#[0-9a-f]{3,8}\b/gi)?.map((h) => h.toLowerCase()))).toEqual(new Set(["#d8d7d1", "#111110", "#ff2e88"]));
    // Tailwind's own @supports feature queries (its @property fallback tests
    // rgb(from red r g b)) are not colors in the output, so they are cut out first.
    expect(built.replace(/@supports[^{]*{/g, "{")).not.toMatch(/\b(?:rgba?|hsla?|oklch|oklab|lab|lch)\(/);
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
    expect(css).toMatch(/--seam-columns: 12;/);
    expect(css).toMatch(/--color-seam: color-mix\(in srgb, var\(--fg\) 9%, transparent\)/);
    expect(css).toMatch(/--rule-slab: 6px;[\s\S]*--rule-outline: 2px;[\s\S]*--rule-divider: 1px;/);
    expect(css).toMatch(/--type-mast-vw: 13\.5vw;[\s\S]*--type-mast-min: 64px;[\s\S]*--type-mast-max: 230px;/);
    expect(css).toMatch(/--type-heading-min: 36px;/);
    expect(css).toMatch(/--leading-mast: 0\.82;[\s\S]*--leading-statement: 0\.9;[\s\S]*--leading-row: 1;/);
    expect(css).toMatch(/--type-sentence-min: 22px;[\s\S]*--type-sentence-max: 32px;/);
    expect(css).toMatch(/--type-body-min: 16px;[\s\S]*--type-body-max: 22px;/);
    expect(css).toMatch(/--type-mono-min: 12px;[\s\S]*--type-mono-max: 16px;/);
    expect(css).toMatch(/--content-max: 1280px;\s*--gutter: clamp\(20px, 6vw, 96px\);/);
  });

  it("frames every public main, the case study's, and the bar and footer around it with one rule: 1280px of content, centered, inside the gutter", () => {
    const frames = css.match(/^\.site > main,\n\.oops > main,\n\.build > :is\(header, main\),\n\.case-study,\n\.site-nav,\n\.case-foot {[^}]*}/gm) ?? [];
    expect(frames).toHaveLength(1);
    expect(squash(frames[0] ?? "")).toMatch(/box-sizing: content-box; max-width: var\(--content-max\); margin-inline: auto; padding-inline: var\(--gutter\);/);
    // No other rule sets the frame's width or its room at the sides.
    // The frame, the seams, the board pour's columns under them (--pour-content), and the nav rhythm's --frame-edge (where the frame's edge falls, to start a row on a whole pixel).
    expect(css.match(/var\(--content-max\)/g)).toHaveLength(4);
    expect(css).toContain("--frame-edge: max(var(--gutter), (100vw - var(--content-max)) / 2);");
    expect(css.match(/padding-inline: var\(--gutter\)/g)).toHaveLength(1);
    expect(read("components/SiteFrame.tsx")).toContain('<div className="site">{children}</div>');
    expect(read("app/(site)/layout.tsx")).toContain("<SiteFrame>{children}</SiteFrame>");
    expect(read("app/(site)/page.tsx")).toMatch(/<main>/);
  });

  it("draws the seams on one fixed viewport layer, a column apart from the content's left edge out to both window edges", () => {
    const seams = squash(css.match(/^\.seams,\n\.seam::before,\n\.pour::before,\n\.pour > i::before {[^}]*}/m)?.[0] ?? "");
    expect(seams).toMatch(/position: fixed; inset: 0; z-index: -1; pointer-events: none;/);
    // One line every twelfth of the content width, in a gradient --seam-reach content widths wide.
    expect(seams).toMatch(/var\(--color-seam\) 0 var\(--rule-divider\), transparent var\(--rule-divider\) calc\(100% \/ \(var\(--seam-columns\) \* var\(--seam-reach\)\)\)/);
    expect(seams).toMatch(/background-size: calc\(min\(var\(--content-max\), 100% - 2 \* var\(--gutter\)\) \* var\(--seam-reach\)\) 100%;/);
    // Centered like the content, so a line lands on the content's left edge. An odd reach would put one mid-column.
    expect(seams).toMatch(/background-position: center top; background-repeat: no-repeat;/);
    expect(Number(css.match(/--seam-reach: (\d+);/)?.[1]) % 2).toBe(1);
    // Nothing paints seams as a box's own background any more: that stopped them at the content's edge.
    expect(css).not.toMatch(/background-(?:clip|origin)/);
  });

  // SiteFrame is the one place that mounts the grain, the seams and the page's div, for the (site) layout and for edit mode.
  // The edit pages wear it too (app/edit/page.tsx, app/edit/photography/page.tsx). Any other mount is a second seam layer.
  it("mounts the seam layer in SiteFrame, between the grain and the page, and in no other file", () => {
    expect(read("components/Seams.tsx")).toContain('<div className="seams" aria-hidden="true" />');
    const mounts = ["app", "components", "lib"].flatMap(filesUnder).filter((f) => /\.tsx$/.test(f) && /<Seams\b/.test(read(f)));
    expect(mounts).toEqual(["components/SiteFrame.tsx"]);
    expect(read("components/SiteFrame.tsx")).toMatch(/<Grain \/>\s*<Seams \/>\s*<div className="site">/);
    for (const page of ["app/(site)/layout.tsx", "app/edit/page.tsx", "app/edit/photography/page.tsx"]) expect(read(page), page).toContain("<SiteFrame>");
  });

  it("sets slab headings on the Tokens page at 0.9, and the mast at 0.82", () => {
    const story = read("stories/Tokens.stories.tsx");
    expect(story).toMatch(/titleSize = \{[^}]*lineHeight: "var\(--leading-statement\)"/);
    expect(story).toMatch(/fontSize: "var\(--type-mast-max\)", lineHeight: "var\(--leading-mast\)"/);
    expect(story).not.toMatch(/--leading-row/);
  });

  it("scans for every CSS named color, not a short list", () => {
    expect(NAMED_COLORS).toHaveLength(148);
    const hits = (src: string) => findLiteralColors(src, false).length;
    expect(hits(`<p style={{ color: "rebeccapurple" }}>x</p>`)).toBe(1);
    expect(hits(`<svg fill="whitesmoke" />`)).toBe(1);
    expect(hits(`<p className="bg-[darkred]">x</p>`)).toBe(1);
    expect(hits(`<p className="bg-[color:darkslategray]">x</p>`)).toBe(1);
    expect(hits(`<p className="text-darkred">x</p>`)).toBe(1);
    expect(findLiteralColors(`a { color: darkred; }`, true)).toHaveLength(1);
    expect(findLiteralColors(`a { border: 1px solid lightgoldenrodyellow; }`, true)).toHaveLength(1);
  });

  it("gives every interactive element a 2px Ink focus outline from one rule", () => {
    // The editor bar sits on an Ink fill, so its ring is drawn in --ground by its own rules, which editor-kit.test.ts checks.
    const rules = css.replace(/[^{}]*\.editor-[^{}]*{[^}]*}/g, "").match(/:focus-visible\s*{[^}]*}/g) ?? [];
    expect(rules).toHaveLength(1);
    expect(rules[0]).toMatch(/outline: var\(--rule-outline\) solid var\(--fg\)/);
  });
});

describe("atelier.motion.json", () => {
  it("holds the pour, and the case-open move's own durations and curves (Bernardo's tuned values)", () => {
    const motion = JSON.parse(read("atelier.motion.json"));
    const ms = (name: string) => Number(css.match(new RegExp(`--${name}:\\s*(\\d+)ms;`))?.[1]);
    const ease = (name: string) => squash(css.match(new RegExp(`--${name}:\\s*([^;]+);`))?.[1] ?? "");
    // The header's group holds for the wait plus the slide.
    expect(motion.durations).toEqual([ms("duration-pour"), ms("duration-case-slide"), ms("duration-case-fade"), ms("duration-case-rest"), ms("case-wait") + ms("duration-case-slide"), ms("duration-spin")]);
    expect(motion.easings.map(squash)).toEqual([ease("ease-pour"), ease("ease-case"), "linear", "ease-out"]);
    // The publishing ring turns at a steady rate: one of the curves already listed.
    expect(motion.easings.map(squash)).toContain(ease("ease-spin"));
  });
});

describe("type", () => {
  it("loads only the allowed font files, with one italic, Archivo's, in a module only the case study layout imports", () => {
    const fonts = read("app/fonts/index.ts");
    expect(fonts).toMatch(/from "next\/font\/local"/);
    expect(fonts).not.toMatch(/next\/font\/google/);
    expect(fonts).toMatch(/src: "\.\/Anton-Latin\.woff2",\s*weight: "400"/);
    expect(fonts).toMatch(/src: "\.\/Archivo-Latin\.woff2",\s*weight: "400 600"/);
    expect(fonts).toMatch(/src: "\.\/JetBrainsMono-Latin\.woff2",\s*weight: "400 700"/);
    expect(fonts).not.toMatch(/italic"|Italic-Latin/);
    expect(fonts.match(/style: "normal"/g)).toHaveLength(3);
    // The root layout imports index.ts, so an italic there would preload on every route.
    const italic = read("app/fonts/italic.ts");
    expect(italic).toMatch(/from "next\/font\/local"/);
    expect(italic).toMatch(/src: "\.\/Archivo-Italic-Latin\.woff2",\s*weight: "400 600",\s*style: "italic",\s*variable: "--font-archivo-italic"/);
    // Among the site's own files, only the case study layout imports it, so no other route preloads it.
    const importers = ["app", "components"].flatMap(filesUnder).filter((f) => /\.tsx?$/.test(f) && /fonts\/italic"/.test(read(f)));
    expect(importers).toHaveLength(1);
    expect(importers[0]).toMatch(/app\/\(site\)\/work\/\[slug\]\/layout\.tsx$/);
  });

  it("commits one woff2 and one OFL license per family, Archivo's italic beside it, and no other font file", () => {
    const files = readdirSync(path.join(root, "app/fonts")).sort();
    expect(files).toEqual([
      "Anton-Latin.woff2",
      "Archivo-Italic-Latin.woff2",
      "Archivo-Latin.woff2",
      "JetBrainsMono-Latin.woff2",
      "OFL-Anton.txt",
      "OFL-Archivo.txt",
      "OFL-JetBrainsMono.txt",
      "index.ts",
      "italic.ts",
    ]);
  });

  it("requests no font from another host in the site or Storybook sources", () => {
    const sources = ["app", ".storybook", "stories", "components"].flatMap(filesUnder).filter((f) => /\.(css|tsx?)$/.test(f));
    expect(sources.filter((f) => /fonts\.(googleapis|gstatic)|next\/font\/google/.test(read(f)))).toEqual([]);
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
    // Selected text is not a box: a ::selection rule may trade the two colors, as the header wall's does.
    // Nor are the video button's and the before and after grip's fills: small Poured grey controls laid over a picture,
    // named in the direction's palette, that hide no grain the page ground shows.
    // Nor are the home index's preview window and its phone dock (Bernardo's pick, Dec 22 2026): opaque layers on purpose,
    // over the rows for as long as one is previewed.
    // Nor is the lightbox's ground (Bernardo's pick, Dec 28 2026, "Grows in place"): the page's ground over the page while
    // an image is open, with a grain and seams of its own drawn on it.
    // Nor is the phone menu's fill (the links and the plus on its Ink boards): it lies on Ink, not on the page.
    // The editor kit's chrome is an opaque layer on purpose (a dialog over a dimmed page), so its rules are out of this count.
    const boxes = css
      .replace(/[^{}]*::selection\s*{[^}]*}/g, "")
      .replace(/\.(?:video-box \.btn|ba-grip|home-preview-sheet|index-dock|lightbox-ground)\s*{[^}]*}/g, "")
      .replace(/[^{}]*\.social-(?:way|plus)[^{}]*{[^}]*}/g, "")
      .replace(/[^{}]*\.(?:editor|index-edit)-[^{}]*{[^}]*}/g, "");
    expect(boxes.match(/background(-color)?:\s*var\(--ground\)/g)).toHaveLength(1);
  });

  it("is mounted by the (site) layout and by nothing outside it", () => {
    expect(read("components/SiteFrame.tsx")).toMatch(/<Grain \/>/);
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
