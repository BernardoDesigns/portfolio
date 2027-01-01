// @vitest-environment happy-dom
import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { StatusChip, type StatusChipProps } from "../../components/editor/PointerMenu";

// Marking pink (docs/specs/status-signal-color.md): one token, the same in both themes, on Publish's fill and the Live dot.
const root = path.resolve(__dirname, "../..");
const read = (file: string) => readFileSync(path.join(root, file), "utf8");
const css = read("app/globals.css");
const rules = css.replace(/\/\*[\s\S]*?\*\//g, "");

function filesUnder(dir: string): string[] {
  return readdirSync(path.join(root, dir)).flatMap((name) => {
    const rel = path.join(dir, name);
    return statSync(path.join(root, rel)).isDirectory() ? filesUnder(rel) : [rel];
  });
}

describe("Marking pink", () => {
  it("is written once, as the --color-signal token in @theme, so both themes and both data-theme overrides share it", () => {
    expect(rules.match(/#ff2e88/gi)).toHaveLength(1);
    expect(rules.match(/--color-signal:/g)).toHaveLength(1);
    expect(rules).toMatch(/@theme\s*{[^}]*--color-signal:\s*#ff2e88;/i);
    // No theme block sets it, so it cannot differ between them.
    for (const block of rules.matchAll(/(?::root:not\(\[data-theme\]\)|\[data-theme="(?:dark|light)"\]|:root)\s*{([^}]*)}/g)) {
      expect(block[1]).not.toMatch(/--color-signal|#ff2e88/i);
    }
  });

  it("appears in no source file but the token: no hex or utility anywhere, and only stories read the token", () => {
    const files = ["app", "components", "stories", ".storybook"]
      .flatMap(filesUnder)
      .filter((file) => /\.(css|tsx?|mdx?)$/.test(file) && file !== "app/globals.css");
    const found = files.filter((file) => /#ff2e88|(?:bg|text|border|ring|outline|fill|stroke)-signal/i.test(read(file)));
    expect(found).toEqual([]);
    const reading = files.filter((file) => /color-signal/.test(read(file)) && !file.startsWith("stories/"));
    expect(reading).toEqual([]);
  });

  it("is read by a primary action's fill (at rest, under the pointer and held), the dot that stands for it, the ring of the hold that opens the editor, the draft sheet, the editor's progress line and a link in a study's text only", () => {
    const users = [...rules.matchAll(/([^{}]+){([^}]*var\(--color-signal\)[^}]*)}/g)].map((m) => [m[1].trim(), m[2].trim()]);
    // A link in a study's text and the line under an embed (Bernardo, Dec 29, 2026): the words themselves, in both themes.
    const links = users.filter(([selector]) => / a$/.test(selector));
    expect(links.map(([selector]) => selector)).toEqual([":is(.rich-text, .case-header, .embed-link, .case-study figcaption, .slide-captions) a"]);
    expect(links[0][1]).toMatch(/^color: var\(--color-signal\);/);
    users.splice(users.indexOf(links[0]), 1);
    expect(users.map(([selector]) => selector)).toEqual([
      ".home-dot-hit::after",
      // The same hold on the Under Construction page's print (Bernardo, Dec 24, 2026).
      ".build-hold::after",
      // The draft sheet (Bernardo, Dec 26, 2026): the sheet's lower edge and the tab that hangs from it. It is the
      // editor's own door, so it is pink on the public page too, for as long as it takes to come down or go up.
      ".draft-sheet",
      ".draft-sheet-tab",
      // The editor's progress line (Bernardo, Dec 24, 2026): its track at a quarter strength and its fill.
      ".editor-progress-track",
      ".editor-progress-fill",
      ".editor-fill",
      ".editor-surface .editor-fill",
      '.editor-surface .editor-fill:hover:not([aria-disabled="true"])',
      '.editor-surface .editor-fill:active:not([aria-disabled="true"])',
      '.editor-dot[data-shape="ready"]',
    ]);
    expect(users[2][1]).toMatch(/border-bottom: var\(--rule-slab\) solid var\(--color-signal\);/);
    expect(users[4][1]).toMatch(/background: color-mix\(in srgb, var\(--color-signal\) 25%, transparent\);/);
    for (const [, body] of [users[3], ...users.slice(5)]) expect(body).toMatch(/background: var\(--color-signal\);/);
  });

  it("keeps Publish pink under the pointer, with an Ink label and the underscore", () => {
    expect(rules.match(/\.editor-surface \.editor-fill:hover:not\(\[aria-disabled="true"\]\)\s*{([^}]*)}/)![1]).toMatch(/color: var\(--color-ink\);/);
    // The underscore rule no longer leaves Publish out, and the generic hover color does.
    expect(rules).toMatch(/\.editor-btn:hover:not\(\[aria-disabled="true"\]\) \.editor-label::after\s*{\s*transform: scaleX\(1\);/);
    expect(rules).toMatch(/\.editor-btn:hover:not\(\[aria-disabled="true"\], \.editor-fill\)\s*{\s*color: var\(--ground\);/);
    expect(rules).not.toMatch(/\.editor-fill:hover:not\(\[aria-disabled="true"\]\):focus-visible/);
  });

  it("holds Publish's label at 5.4:1 in Ink, with a 1px ring in the pill's type color that goes to 2px with focus", () => {
    const lin = (c: number) => ((c /= 255) <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
    const lum = ([r, g, b]: number[]) => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
    const [pink, ink] = [lum([0xff, 0x2e, 0x88]), lum([0x11, 0x11, 0x10])];
    expect((pink + 0.05) / (ink + 0.05)).toBeGreaterThanOrEqual(5.39);
    const fill = rules.match(/\.editor-surface \.editor-fill\s*{([^}]*)}/)![1];
    expect(fill).toMatch(/color: var\(--color-ink\);/);
    expect(fill).toMatch(/border-color: var\(--ground\);/);
    expect(fill).toMatch(/font-weight: 700;/);
    expect(rules).toMatch(/\.editor-surface \.editor-btn:is\(\.editor-fill, \.editor-line\):focus-visible,[^{]*{\s*outline: var\(--rule-outline\) solid var\(--ground\);/);
    // Disabled drops the fill: no pink.
    expect(rules.match(/\.editor-surface \.editor-fill\[aria-disabled="true"\]\s*{([^}]*)}/)![1]).toMatch(/background: transparent;/);
  });

  it("draws the dot 10 by 10px, with a 2px edge on the ring and the dashed ring and a 1px ring on the pink dot", () => {
    expect(rules.match(/\.editor-dot\s*{([^}]*)}/)![1]).toMatch(/width: 10px;\s*height: 10px;/);
    expect(rules.match(/\.editor-dot\[data-shape="ring"\],\s*\.editor-dot\[data-shape="dashed"\]\s*{([^}]*)}/)![1]).toMatch(/border: 2px solid currentColor;/);
    expect(rules.match(/}\s*\.editor-dot\[data-shape="dashed"\]\s*{([^}]*)}/)![1]).toMatch(/border-style: dashed;/);
    expect(rules.match(/\.editor-dot\[data-shape="ready"\]\s*{([^}]*)}/)![1]).toMatch(/border: var\(--rule-divider\) solid currentColor;/);
    // Only the dashed ring moves: it turns, in front of Publishing (Bernardo's ruling, Dec 14, 2026) and on the folded dot (Dec 26, 2026). Nothing else does.
    const moving = (rules.match(/[^{}]*\.editor-dot[^{]*{[^}]*}/g) ?? []).filter((r) => /animation|transition|transform|rotate/.test(r)).map((r) => r.split("{")[0].trim());
    expect(moving).toEqual(['.editor-dot[data-shape="dashed"]', '.editor-dot[data-shape="dashed"]']);
  });

  it("makes the dot pink only when Publish is, keeps the words and the accessible name, and puts the warning triangle on both retries", () => {
    const chip = (props: Partial<StatusChipProps>) =>
      renderToStaticMarkup(createElement(StatusChip, { status: "saved", onAction: () => {}, ...props }));
    const shape = (props: Partial<StatusChipProps>) => chip(props).match(/<div class="editor-surface editor-chip">.*?class="editor-dot" data-shape="(\w+)"/)?.[1];
    for (const status of ["saved", "unpublished"] as const) {
      expect(shape({ status })).toBe("ready");
      expect(shape({ status, canPublish: false })).toBe("solid");
    }
    expect(shape({ status: "saving" })).toBe("ring");
    expect(shape({ status: "live" })).toBe("solid");
    expect(shape({ status: "error" })).toBe("solid");
    expect(shape({ status: "unpublished", publishing: true })).toBe("dashed");
    expect(shape({ status: "saving", publishing: true })).toBe("dashed");
    expect(chip({ status: "error" })).toMatch(/<svg[^>]*>(?:(?!<\/svg>).)*<\/svg>Not saved · Retry/);
    expect(chip({ failed: "publish" })).toMatch(/<svg[^>]*>(?:(?!<\/svg>).)*<\/svg>Retry publish/);
    const words = { saved: "Saved · draft", saving: "Saving", unpublished: "Unpublished changes", live: "Live", error: "Not saved" } as const;
    for (const [status, text] of Object.entries(words)) {
      expect(chip({ status: status as StatusChipProps["status"] })).toContain(`<span class="editor-chip-words">${text}</span>`);
    }
  });

  it("is placed in docs/direction.md as the Marking pink line, and the Never line has no green saved state", () => {
    const direction = read("docs/direction.md");
    expect(direction).toContain("- #FF2E88 Marking pink | only on: the fill of a primary action in the editor chrome (Publish, the sign-in button), the folded bar's dot while Publish is pink (the same pink in both themes)");
    expect(direction).toMatch(/Never: a hue anywhere except Marking pink in the editor chrome, in the two things that open it \(the ring of the hold, and the draft sheet's edge and tab while it comes down or goes up\), on a link in a case study's text and on the Ask the map widget's "Show the path" button, so the rest of the public site stays two-tone, with no GitHub green in the activity facade, no blue link and no red error\./);
    expect(direction).toContain("It is that one button's exception: no other button on a public page, in a widget or out of one, is pink");
    expect(direction).not.toMatch(/green saved state|Publish's full fill/);
    expect(direction).toMatch(/Marking pink does not trade/);
  });
});
