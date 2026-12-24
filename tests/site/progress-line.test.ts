import { readFileSync } from "node:fs";
import path from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { BlockFrame } from "../../components/editor/BlockFrame";
import { FileField } from "../../components/editor/FileField";
import { ProgressLine } from "../../components/editor/ProgressLine";

// The progress line (Bernardo, Dec 24, 2026): the sign that an upload is under way, on the block and in Settings.
const root = path.resolve(__dirname, "../..");
const css = readFileSync(path.join(root, "app/globals.css"), "utf8");
const section = css.slice(css.indexOf("/* ==== Progress line ===="), css.indexOf("/* ==== Case study blocks"));
const rules = section.replace(/\/\*[\s\S]*?\*\//g, "");
const rule = (selector: string) => rules.match(new RegExp(`(?:^|})\\s*${selector.replace(/[.[\]:*>"=()]/g, "\\$&")}\\s*{([^}]*)}`))?.[1] ?? "";
const noop = () => {};

describe("progress line", () => {
  it("is a progressbar named by its words, with how far it has come, and shows the words", () => {
    const out = renderToStaticMarkup(createElement(ProgressLine, { value: 0.42, words: "Uploading 42%" }));
    expect(out).toBe(
      '<div class="editor-progress" style="--progress:0.42" role="progressbar" aria-label="Uploading 42%" aria-valuemin="0" aria-valuemax="100" aria-valuenow="42"><span class="editor-progress-track"><span class="editor-progress-fill"></span></span><span class="editor-progress-words">Uploading 42%</span></div>',
    );
  });

  it("is busy, with no number, when there is nothing to count", () => {
    const out = renderToStaticMarkup(createElement(ProgressLine, { value: null, words: "Making web sizes" }));
    expect(out).toContain('data-busy=""');
    expect(out).not.toContain("aria-valuenow");
    expect(out).toContain('aria-label="Making web sizes"');
  });

  it("keeps the number between 0 and 1", () => {
    expect(renderToStaticMarkup(createElement(ProgressLine, { value: 1.4, words: "Uploading" }))).toContain('aria-valuenow="100"');
    expect(renderToStaticMarkup(createElement(ProgressLine, { value: -1, words: "Uploading" }))).toContain('aria-valuenow="0"');
  });

  it("is drawn only, and hidden from a screen reader, when it has no words of its own", () => {
    const out = renderToStaticMarkup(createElement(ProgressLine, { value: 0.5 }));
    expect(out).toContain('aria-hidden="true"');
    expect(out).not.toMatch(/role=|editor-progress-words/);
  });
});

describe("progress line in the file field", () => {
  const field = (props: object) => renderToStaticMarkup(createElement(FileField, { label: "Image", hasFile: false, accept: "image/png", onPick: noop, ...props }));

  it("is not there until a file is on its way", () => {
    expect(field({})).not.toContain("editor-progress");
  });

  it("lies in the row, drawn only, while the status line says it in words", () => {
    const out = field({ status: "Uploading 42%", progress: 0.42 });
    expect(out).toMatch(/<div class="editor-file-row">.*<input [^>]*\/><div class="editor-progress" style="--progress:0.42" aria-hidden="true">/);
    expect(out).toContain('<p role="status">Uploading 42%</p>');
    expect(field({ status: "Making web sizes…", progress: null })).toContain('data-busy=""');
  });
});

describe("progress line on a block", () => {
  const frame = (props: object) => renderToStaticMarkup(createElement(BlockFrame, { onSelect: noop, onDeselect: noop, children: createElement("figure"), ...props } as never));

  it("draws nothing and marks nothing until a job is given", () => {
    const out = frame({});
    expect(out).not.toContain("editor-progress");
    expect(out).not.toContain("data-progress");
  });

  it("marks the block and draws the line after it, with its words", () => {
    const out = frame({ progress: { value: 0.1, words: "Uploading 10%" } });
    expect(out).toMatch(/<div class="editor-block"[^>]* data-progress=""/);
    expect(out).toMatch(/<figure><\/figure><div class="editor-progress"[^>]*role="progressbar"[^>]*aria-valuenow="10"/);
  });
});

describe("progress line, drawn", () => {
  it("is slab weight (6px) along the top edge, over the block, and takes no click", () => {
    expect(rule(".editor-progress")).toMatch(/position: absolute;[^}]*top: 0;\s*left: 0;\s*width: 100%;\s*pointer-events: none;/);
    expect(rule(".editor-progress-track")).toMatch(/height: var\(--rule-slab\);\s*overflow: hidden;/);
  });

  it("fills from the left as far as it has come, over the pour's time", () => {
    expect(rule(".editor-progress-fill")).toMatch(/transform-origin: left;\s*transform: scaleX\(var\(--progress, 0\)\);\s*transition: transform var\(--duration-pour\) var\(--ease-spin\);/);
  });

  it("sweeps a third of the line when there is nothing to count, and holds still under reduced motion", () => {
    expect(rule(".editor-progress[data-busy] .editor-progress-fill")).toMatch(/width: 35%;\s*transform: none;\s*transition: none;\s*animation: progress-sweep var\(--duration-spin\) var\(--ease-pour\) infinite;/);
    const still = rules.match(/@media \(prefers-reduced-motion: reduce\)\s*{\s*\.editor-progress-fill\s*{([^}]*)}\s*\.editor-progress\[data-busy\] \.editor-progress-fill\s*{([^}]*)}/)!;
    expect(still[1]).toMatch(/transition: none;/);
    expect(still[2]).toMatch(/width: 100%;\s*opacity: 0\.5;\s*animation: none;/);
  });

  it("sets its words in mono, 14px, in the page's type color, under the line at the left", () => {
    expect(rule(".editor-progress-words")).toMatch(/margin: 10px 0 0 12px;\s*font-family: var\(--font-mono\);\s*font-size: 14px;[^}]*color: var\(--fg\);/);
  });

  it("dims the block's pictures under it, and lies on the file row's own rule", () => {
    expect(rule(".editor-block[data-progress] img")).toMatch(/opacity: 0\.45;/);
    expect(rule(".editor-file-row .editor-progress")).toMatch(/top: auto;\s*bottom: calc\(var\(--rule-divider\) \* -1\);/);
  });

  it("gives a widget's waiting line the page's ink and never pink, with the same sweep", () => {
    const wait = rules.slice(rules.indexOf(".widget-wait"));
    expect(wait).not.toMatch(/color-signal/);
    expect(rule(".widget-wait::before")).toMatch(/background: color-mix\(in srgb, var\(--fg\) 25%, transparent\);/);
    expect(rule(".widget-wait::after")).toMatch(/width: 35%;\s*background: var\(--fg\);\s*animation: progress-sweep var\(--duration-spin\) var\(--ease-pour\) infinite;/);
    expect(rules).toMatch(/@media \(prefers-reduced-motion: reduce\)\s*{\s*\.widget-wait::after\s*{[^}]*animation: none;/);
    expect(rule(".widget-wait")).toMatch(/pointer-events: none;/);
  });

  it("writes no color of its own", () => {
    expect(rules).not.toMatch(/#[0-9a-f]{3,}|rgba?\(|hsl/i);
  });
});
